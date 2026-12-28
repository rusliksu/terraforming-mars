import {getAutomationCompatibility, automationUnavailableReason} from '../bot/AutomationCompatibility';
import prometheus from '@prometheus-io/client';
import {Database} from './Database';
import {Game} from '../Game';
import {IGame} from '../IGame';
import {PlayerId, GameId, SpectatorId, isGameId, ParticipantId} from '../../common/Types';
import {IGameLoader} from './IGameLoader';
import {GameIdLedger} from './IDatabase';
import {Cache} from './Cache';
import {needsBotRecovery} from './ParticipantBackfill';
import {MultiMap} from 'mnemonist';
import {timeAsync} from '../utils/timer';
import {durationToMilliseconds} from '../utils/durations';
import {CacheConfig} from './CacheConfig';
import {databaseMetrics} from './MetricsDelegate';
import {rebuildLiveGameFromJournal} from './ReplayJournal';
import {Clock} from '../../common/Timer';
import {EloSyncService} from '../elo/EloSyncService';
import {appendCanceledLogMessages} from '../logs/appendCanceledLogMessages';
import {logIrreversibleUndo} from '@/server/logs/logIrreversibleUndo';
import {Phase} from '../../common/Phase';
import {BotTakeoverManager} from '../bot/BotTakeoverManager';
import type {SurrenderBotManager} from '../surrender/SurrenderService';
import {serverId} from '../utils/server-ids';

export type BotReconciliationResult = {
  scanned: number;
  started: number;
  alreadyActive: number;
  failed: number;
};

const metrics = {
  initialize: new prometheus.Gauge({
    name: 'gameloader_initialize',
    help: 'Time to load all games',
    registers: [prometheus.register],
  }),
  evictions: new prometheus.Counter({
    name: 'gameloader_evictions',
    help: 'Game evictions count',
    registers: [prometheus.register],
  }),
  logsTrimmed: new prometheus.Counter({
    name: 'game_log_trimmed',
    help: 'Number of resident game logs dropped from memory while idle',
    registers: [prometheus.register],
  }),
  logsRestored: new prometheus.Counter({
    name: 'game_log_restored',
    help: 'Number of resident game logs reloaded from the database on access',
    registers: [prometheus.register],
  }),
  gamesCreated: new prometheus.Counter({
    name: 'game_created',
    help: 'Number of games created',
    labelNames: ['players', 'require_login'] as const,
    registers: [prometheus.register],
  }),
  gamesFinished: new prometheus.Counter({
    name: 'game_finished',
    help: 'Number of games finished',
    labelNames: ['players'] as const,
    registers: [prometheus.register],
  }),
  gamesPurged: new prometheus.Counter({
    name: 'game_purged',
    help: 'Number of games deleted because they are too old',
    labelNames: ['players'] as const,
    registers: [prometheus.register],
  }),
  expiredSessionsDeleted: new prometheus.Counter({
    name: 'expired_sessions_deleted',
    help: 'Number of expired sessions deleted from storage',
    registers: [prometheus.register],
  }),
  gamesInMemory: new prometheus.Gauge({
    name: 'games_in_memory',
    help: 'Number of games currently loaded in memory',
    labelNames: ['has_log'] as const,
    registers: [prometheus.register],
    collect() {
      const counts = GameLoader.getLoadedGameCount();
      this.set({has_log: 'true'}, counts.untrimmed);
      this.set({has_log: 'false'}, counts.trimmed);
    },
  }),
  idleTime: new prometheus.Gauge({
    name: 'games_idle_time_seconds',
    help: 'Point-in-time distribution of idle time (seconds since last access) across games resident in memory, as cumulative histogram-style buckets. This is a snapshot gauge, not a cumulative histogram.',
    labelNames: ['le'] as const,
    registers: [prometheus.register],
    collect() {
      GameLoader.collectIdleTimes(this);
    },
  }),
};

/**
 * Loads games from javascript memory or database
 * Loads games from database sequentially as needed
 */
export class GameLoader implements IGameLoader {
  private static instance: GameLoader;

  private cache: Cache;
  private readonly config: CacheConfig;
  private readonly clock: Clock;
  private readonly botTakeoverManager: SurrenderBotManager;
  private readonly botServerId: string;
  private purgedGames: Array<GameId>;
  private readonly replacedGames = new WeakSet<IGame>();

  private constructor(
    config: CacheConfig,
    clock: Clock,
    botTakeoverManager: SurrenderBotManager = BotTakeoverManager.INSTANCE,
    botServerId: string = serverId,
  ) {
    this.config = config;
    this.clock = clock;
    this.botTakeoverManager = botTakeoverManager;
    this.botServerId = botServerId;
    this.cache = new Cache(config, clock);
    this.cache.on('evicted', (count: number) => metrics.evictions.inc(count));
    this.cache.on('trimmed', (count: number) => metrics.logsTrimmed.inc(count));
    this.purgedGames = [];
    timeAsync(this.cache.load())
      .then((v) => {
        metrics.initialize.set(v.duration);
      });
  }

  public static getInstance(): IGameLoader {
    if (!GameLoader.instance) {
      const config = parseConfigString(process.env.GAME_CACHE ?? '');
      GameLoader.instance = new GameLoader(config, new Clock());
    }
    return GameLoader.instance;
  }

  public static prepareBotRecovery(): Promise<() => BotReconciliationResult> {
    const instance = GameLoader.getInstance();
    if (!(instance instanceof GameLoader)) {
      return Promise.resolve(emptyBotReconciliationResult);
    }
    return instance.prepareBotRecovery();
  }

  public static newTestInstance(
    config: CacheConfig,
    clock: Clock,
    botTakeoverManager: SurrenderBotManager = BotTakeoverManager.INSTANCE,
    botServerId: string = serverId,
  ): GameLoader {
    return new GameLoader(config, clock, botTakeoverManager, botServerId);
  }

  public static getLoadedGameCount(): {trimmed: number, untrimmed: number} {
    return GameLoader.instance?.cache.countLoadedGames() ?? {trimmed: 0, untrimmed: 0};
  }

  public static getIdleTimes(): Array<number> {
    const loader = GameLoader.getInstance();
    return loader instanceof GameLoader ? loader.cache.idleTimes() : [];
  }

  // Populates `gauge` with the cumulative histogram-style distribution of
  // resident-game idle time (seconds since last access) across fixed buckets.
  public static collectIdleTimes(gauge: prometheus.Gauge<'le'>): void {
    const bucketBoundsSeconds = [60, 300, 900, 1800, 3600, 10800, 21600, 86400, Infinity];
    const idleSeconds = GameLoader.getIdleTimes().map((millis) => millis / 1000);
    for (const le of bucketBoundsSeconds) {
      const count = idleSeconds.filter((seconds) => seconds <= le).length;
      gauge.set({le: le === Infinity ? '+Inf' : String(le)}, count);
    }
  }

  public resetForTesting(): void {
    this.cache = new Cache(this.config, this.clock);
    this.cache.load();
  }

  /**
   * Returns the time in milliseconds since `gameId` was last accessed, or
   * undefined if the game is not resident in memory.
   */
  public idleTimeMillis(gameId: GameId): number | undefined {
    return this.cache.idleTimeMillis(gameId);
  }

  public async add(game: IGame): Promise<void> {
    const d = await this.cache.getGames();
    const isNew = !d.games.has(game.id);
    const previous = d.games.get(game.id);
    if (previous !== undefined && previous !== game) {
      this.replacedGames.add(previous);
      // A replaced instance must not keep mailing notices for the state it lost.
      previous.retireTelegramTurnNotices();
    }
    // Cancelling a reload can restore the original instance as the current game.
    this.replacedGames.delete(game);
    d.games.set(game.id, game);
    this.cache.touch(game.id);
    if (game.spectatorId !== undefined) {
      d.participantIds.set(game.spectatorId, game.id);
    }
    for (const player of game.players) {
      d.participantIds.set(player.id, game.id);
    }
    if (isNew) {
      metrics.gamesCreated.inc({players: String(game.players.length), require_login: String(game.gameOptions.experiment?.auth === true)});
    }
  }

  public async getIds(): Promise<Array<GameIdLedger>> {
    const d = await this.cache.getGames();
    const map = new MultiMap<GameId, ParticipantId>();
    d.participantIds.forEach((gameId, participantId) => map.set(gameId, participantId));
    const arry: Array<[GameId, Array<PlayerId | SpectatorId>]> = Array.from(map.associations());
    return arry.map(([gameId, participantIds]) => ({gameId, participantIds}));
  }

  public async isCached(gameId: GameId): Promise<boolean> {
    const d = await this.cache.getGames();
    return d.games.get(gameId) !== undefined;
  }

  public async getGame(id: GameId | PlayerId | SpectatorId, forceLoad: boolean = false): Promise<IGame | undefined> {
    const d = await this.cache.getGames();
    const gameId = isGameId(id) ? id : d.participantIds.get(id);
    if (gameId === undefined) {
      return undefined;
    }

    // 1. Check the cache as long as forceLoad isn't true.
    const cached = d.games.get(gameId);
    if (forceLoad === false && cached !== undefined) {
      this.cache.touch(gameId);
      // An idle sweep may have dropped the log to save memory (see Cache.trimIdleLogs).
      // Reload it from the database before returning so callers never see or persist a
      // truncated log.
      if (cached.gameLog.length === 0) {
        await this.restoreGameLog(cached);
      }
      this.reconcileGame(cached);
      return cached;
    }

    // 2. The game isn't cached. If it's in the database, there will still be an entry
    // for it in the cache.
    if (d.games.has(gameId)) {
      try {
        const serializedGame = await Database.getInstance().getGame(gameId);
        if (serializedGame === undefined) {
          console.error(`GameLoader:loadGame: game ${gameId} not found`);
          return undefined;
        }
        let game: IGame = Game.deserialize(serializedGame, {saveGame: this.saveGame.bind(this), resumeSavedAction: true});
        game = await this.restoreReplayJournal(game);
        await this.add(game);
        this.reconcileGame(game);
        console.log(`GameLoader loaded game ${gameId} into memory from database`);
        return game;
      } catch (e) {
        console.error('GameLoader:loadGame', e);
        return undefined;
      }
    }

    // Otherwise the game ID isn't valid.
    return undefined;
  }

  /**
   * Reattaches the persisted one-step undo journal to a freshly loaded game.
   *
   * A game without the option, without a journal, or with a journal that no longer matches the
   * loaded state simply loads without step undo. Nothing here can fail the load.
   */
  private async restoreReplayJournal(game: IGame): Promise<IGame> {
    if (game.gameOptions.undoStepOption !== true) {
      return game;
    }
    let journal;
    try {
      journal = await Database.getInstance().readReplayJournal(game.id);
    } catch (error) {
      this.countReplayJournal('replayJournalDroppedCorrupt');
      console.error('GameLoader:readReplayJournal', error);
      return game;
    }
    if (journal === undefined) {
      return game;
    }
    const result = rebuildLiveGameFromJournal(game, journal);
    if (result.kind === 'restored') {
      this.countReplayJournal('replayJournalRestored');
      if (result.game !== game) {
        game.retireTelegramTurnNotices();
      }
      return result.game;
    }
    const counter = result.reason === 'missing_root' ? 'replayJournalDroppedMissingRoot' :
      result.reason === 'fingerprint' ? 'replayJournalDroppedFingerprint' :
        'replayJournalDroppedCorrupt';
    this.countReplayJournal(counter);
    return game;
  }

  private countReplayJournal(operation: string): void {
    try {
      databaseMetrics.operationCount.inc({operation});
    } catch (_error) {
      // Observability must never break loading.
    }
  }

  /**
   * Loads unfinished bot games before the server accepts requests.
   * The returned callback starts the bots once they can reach the HTTP server.
   */
  public async prepareBotRecovery(): Promise<() => BotReconciliationResult> {
    const games: Array<IGame> = [];
    let failed = 0;
    const ids = await this.getIds();
    const skipRecovery = this.cache.takeRecoveryExclusions();
    const database = Database.getInstance();

    for (const {gameId} of ids) {
      if (skipRecovery.has(gameId)) {
        continue;
      }
      try {
        const serialized = await database.getGame(gameId);
        if (!needsBotRecovery(serialized)) {
          continue;
        }
        const game = await this.restoreReplayJournal(Game.deserialize(serialized, {saveGame: this.saveGame.bind(this), resumeSavedAction: true}));
        await this.add(game);
        games.push(game);
      } catch (_error) {
        failed++;
        console.error('Unable to inspect game during bot recovery', {gameId});
      }
    }

    return () => {
      const result = {scanned: ids.length, started: 0, alreadyActive: 0, failed};
      for (const game of games) {
        const seats = new Set([...game.botPlayerIds, ...game.surrenderedPlayerIds]);
        mergeBotReconciliationResult(result, this.reconcileGame(game, seats));
      }
      console.info('Bot recovery completed', result);
      return result;
    };
  }

  private reconcileGame(game: IGame, seats: ReadonlySet<PlayerId> = game.surrenderedPlayerIds): BotReconciliationResult {
    const result = emptyBotReconciliationResult();
    if (game.phase === Phase.END) {
      return result;
    }

    for (const playerId of seats) {
      if (this.botTakeoverManager.isActive(playerId)) {
        result.alreadyActive++;
        continue;
      }
      try {
        game.getPlayerById(playerId);
        const compatibility = getAutomationCompatibility(game.gameOptions);
        const reason = automationUnavailableReason(compatibility);
        if (reason !== undefined) {
          result.failed++;
          console.warn('Bot unavailable', {gameId: game.id, reason});
          continue;
        }
        this.botTakeoverManager.start({compatibility, gameId: game.id, playerId, serverId: this.botServerId});
        result.started++;
      } catch (_error) {
        result.failed++;
        console.error('Unable to restore bot', {gameId: game.id});
      }
    }
    return result;
  }

  /**
   * Reloads the `gameLog` for a resident game whose log was dropped by an idle sweep.
   * The database copy always retains the full log; we read that copy and move its log
   * onto the live game object rather than deserializing the whole game.
   */
  private async restoreGameLog(game: IGame): Promise<void> {
    const serializedGame = await Database.getInstance().getGame(game.id);
    game.gameLog = serializedGame.gameLog;
    metrics.logsRestored.inc();
  }

  public async getGameAt(gameId: GameId, saveId: number): Promise<IGame> {
    const serializedGame = await Database.getInstance().getGameVersion(gameId, saveId);
    return Game.deserialize(serializedGame, {simulation: true, saveGame: this.saveGame.bind(this)});
  }

  public async getGameAtOrBefore(gameId: GameId, saveId: number): Promise<IGame> {
    return this.getGameAt(gameId, await this.getSaveIdAtOrBefore(gameId, saveId));
  }

  public async restoreGameAt(gameId: GameId, saveId: number, turnUndo?: {current: IGame, hidden: boolean}): Promise<IGame> {
    const current = await this.getGame(gameId);
    if (current === undefined) {
      console.error('GameLoader cannot find game ' + gameId);
      throw new Error('Cannot find game');
    }
    const database = Database.getInstance();
    // A handoff can only restore the exact checkpoint that the player inspected.
    if (turnUndo && current !== turnUndo.current) {
      throw new Error('The game has changed');
    }
    const restoreSaveId = turnUndo ? saveId : await this.getSaveIdAtOrBefore(gameId, saveId);
    const saveIds = await database.getSaveIds(gameId);
    const deletes = saveIds.filter((id) => id > restoreSaveId).length;
    if (turnUndo && deletes !== 1) {
      throw new Error('Expected exactly one handoff checkpoint');
    }
    if (!turnUndo && deletes > 0) {
      await database.deleteGameNbrSaves(gameId, deletes);
    }
    const serializedGame = await database.getGameVersion(gameId, restoreSaveId);
    // Undoing the recipient's action must not reopen an earlier handoff.
    delete serializedGame.turnUndo;
    if (turnUndo) {
      serializedGame.undoCount = current.undoCount + 1;
      serializedGame.shadowInputSeq = current.shadowInputSeq + 1;
    }
    const game = Game.deserialize(serializedGame, {saveGame: this.saveGame.bind(this), resumeSavedAction: !!turnUndo});
    appendCanceledLogMessages(current, game);
    if (turnUndo) {
      if (turnUndo.hidden) {
        logIrreversibleUndo(game, game.activePlayer.id);
      }
      // Persist the canceled log and counters before discarding the later saves.
      game.lastSaveId = restoreSaveId;
      try {
        game.save();
        await game.saveGamePromise;
        await database.deleteGameNbrSaves(gameId, deletes);
      } catch (error) {
        game.retireTelegramTurnNotices();
        throw error;
      }
    } else {
      game.undoCount++;
    }
    await this.add(game);
    return game;
  }

  private async getSaveIdAtOrBefore(gameId: GameId, saveId: number): Promise<number> {
    const saveIds = await Database.getInstance().getSaveIds(gameId);
    const resolvedSaveId = saveIds
      .filter((id) => id <= saveId)
      .sort((a, b) => b - a)[0];
    if (resolvedSaveId === undefined) {
      throw new Error(`Game ${gameId} not found at or before save_id ${saveId}`);
    }
    return resolvedSaveId;
  }

  public mark(gameId: GameId) {
    this.cache.mark(gameId);
  }

  public sweep(): void {
    this.cache.sweep();
  }

  /** Waits for the pending save of every resident game; used by the shutdown drain. */
  public async flush(): Promise<void> {
    const data = await this.cache.getGames();
    const pending: Array<Promise<void>> = [];
    for (const game of data.games.values()) {
      if (game !== undefined) {
        pending.push(game.saveGamePromise);
      }
    }
    await Promise.allSettled(pending);
  }

  /**
   * Forgets a game that was deleted from the database: rejects later saves (saveGame
   * checks purgedGames) and drops the in-memory copy with its participant ids right away.
   * The caller deletes the game's rows from the database; this only invalidates the cache.
   */
  public async deleteGame(gameId: GameId): Promise<void> {
    const wasPurged = this.purgedGames.includes(gameId);
    if (!wasPurged) {
      this.purgedGames.push(gameId);
    }
    try {
      await Database.getInstance().deleteGame(gameId);
    } catch (err) {
      if (!wasPurged) {
        this.purgedGames = this.purgedGames.filter((id) => id !== gameId);
      }
      throw err;
    }
    const games = await this.cache.getGames();
    games.games.get(gameId)?.retireTelegramTurnNotices();
    this.cache.remove(gameId);
  }

  public async completeGame(game: IGame) {
    this.assertNotReplaced(game);
    const database = Database.getInstance();
    await database.saveGame(game);
    try {
      this.mark(game.id);
      await database.markFinished(game.id);
      await EloSyncService.getInstance().recordCompletedGame(game);
      metrics.gamesFinished.inc({players: String(game.players.length)});
      await this.maintenance();
    } catch (err) {
      console.error(err);
    }
  }

  public saveGame(game: IGame): Promise<void> {
    this.assertNotReplaced(game);
    if (this.purgedGames.includes(game.id)) {
      throw new Error('This game no longer exists');
    }
    return Database.getInstance().saveGame(game);
  }

  private assertNotReplaced(game: IGame): void {
    if (this.replacedGames.has(game)) {
      throw new Error('Game state changed; reload before saving.');
    }
  }

  public async maintenance() {
    const database = Database.getInstance();
    const orphanParticipants = await database.deleteOrphanParticipants();
    if (orphanParticipants > 0) {
      console.log(`Removed ${orphanParticipants} orphan participant rows`);
    }
    const purgedGames = await database.purgeUnfinishedGames();
    this.purgedGames.push(...purgedGames);
    metrics.gamesPurged.inc(purgedGames.length);
    await database.compressCompletedGames();
    const prunedSessions = await database.deleteExpiredSessions();
    metrics.expiredSessionsDeleted.inc(prunedSessions);
  }
}

function emptyBotReconciliationResult(): BotReconciliationResult {
  return {scanned: 0, started: 0, alreadyActive: 0, failed: 0};
}

function mergeBotReconciliationResult(
  target: BotReconciliationResult,
  source: BotReconciliationResult,
): void {
  target.started += source.started;
  target.alreadyActive += source.alreadyActive;
  target.failed += source.failed;
}

function parseConfigString(stringValue: string): CacheConfig {
  const options: CacheConfig = {
    sweep: 'manual', // default is manual
    evictMillis: durationToMilliseconds('15m'),
    sleepMillis: durationToMilliseconds('5m'),
    idleMillis: durationToMilliseconds('1h'),
    recentAccessMillis: durationToMilliseconds('30s'),
  };
  const parsed = Object.fromEntries((stringValue ?? '').split(';').map((s) => s.split('=', 2)));
  if (parsed.sweep === 'auto' || parsed.sweep === 'manual') {
    options.sweep = parsed.sweep;
  } else if (parsed.sweep !== undefined) {
    throw new Error('invalid sweep option from GAME_CACHE: ' + parsed.sweep);
  }
  const evictMillis = durationToMilliseconds(parsed.eviction_age);
  if (!isNaN(evictMillis)) {
    options.evictMillis = evictMillis;
  }
  const sleepMillis = durationToMilliseconds(parsed.sweep_freq);
  if (!isNaN(sleepMillis)) {
    options.sleepMillis = sleepMillis;
  }
  // Set idle_age=0s to disable idle eviction; a bare 0 parses to NaN and is ignored.
  const idleMillis = durationToMilliseconds(parsed.idle_age);
  if (!isNaN(idleMillis)) {
    options.idleMillis = idleMillis;
  }
  return options;
}
