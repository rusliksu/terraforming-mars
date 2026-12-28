import {Reset} from '@/server/routes/Reset';
import {PlayerInput} from '@/server/routes/PlayerInput';
import {ApiWaitingFor} from '@/server/routes/ApiWaitingFor';
import {Server} from '@/server/models/ServerModel';
import {RouteTestScaffolding} from '../routes/RouteTestScaffolding';
import {MockResponse} from '../routes/HttpMocks';
import {expect} from 'chai';
import {Game} from '../../src/server/Game';
import {GameLoader} from '../../src/server/database/GameLoader';
import {Player} from '../../src/server/Player';
import {SerializedGame} from '../../src/server/SerializedGame';
import {TestPlayer} from '../TestPlayer';
import {GameIdLedger, IDatabase} from '../../src/server/database/IDatabase';
import {snapshotFromActionReplayState} from '../../src/server/database/ReplayJournal';
import {prepareActionReplayEntry, recordAcceptedActionReplayEntry} from '../../src/server/game/ActionReplay';
import {GameId, ParticipantId, PlayerId, SpectatorId} from '../../src/common/Types';
import {restoreTestDatabase, restoreTestGameLoader, setTestDatabase, setTestGameLoader} from '../testing/setup';
import {sleep, testGame} from '../TestingUtils';
import {InMemoryDatabase} from '../testing/InMemoryDatabase';
import {FakeClock} from '../common/FakeClock';
import {BotTakeoverManager} from '../../src/server/bot/BotTakeoverManager';
import {Phase} from '../../src/common/Phase';
import {Payment} from '../../src/common/inputs/Payment';
import {cast} from '../../src/common/utils/utils';
import {ArcticAlgae} from '@/server/cards/base/ArcticAlgae';
import {OptimalAerobraking} from '../../src/server/cards/base/OptimalAerobraking';
import {OrOptions} from '../../src/server/inputs/OrOptions';
import {SelectProjectCardToPlay} from '../../src/server/inputs/SelectProjectCardToPlay';
import {UndoActionOption} from '../../src/server/inputs/UndoActionOption';

function newBotManager(options: {startError?: Error}) {
  const active = new Set<PlayerId>();
  const starts: Array<Parameters<BotTakeoverManager['start']>[0]> = [];
  const manager: Pick<BotTakeoverManager, 'isActive' | 'start' | 'stop'> = {
    isActive: (playerId) => active.has(playerId),
    start: (startOptions) => {
      if (options.startError !== undefined) {
        throw options.startError;
      }
      active.add(startOptions.playerId);
      starts.push(startOptions);
      return {
        gameId: startOptions.gameId,
        playerId: startOptions.playerId,
        pid: 123,
        startedAtMs: 1,
        logFile: 'bot.log',
      };
    },
    stop: (playerId) => {
      active.delete(playerId);
      return undefined;
    },
  };
  return {active, manager, starts};
}

class TestDatabase extends InMemoryDatabase {
  public failure: 'getGameIds' | 'getParticipants' | undefined = undefined;
  public getGameSleep = 0;
  public gameReads = 0;
  public extraParticipants: Array<GameIdLedger> = [];
  public readonly omittedParticipantGames = new Set<GameId>();
  public readonly storedParticipants: Array<GameIdLedger> = [];

  override async getGame(gameId: GameId): Promise<SerializedGame> {
    this.gameReads++;
    const game = await super.getGame(gameId);
    await sleep(this.getGameSleep);
    return game;
  }

  override getGameIds(): Promise<GameId[]> {
    if (this.failure === 'getGameIds') {
      return Promise.reject(new Error('error'));
    }
    return super.getGameIds();
  }
  override getParticipants(): Promise<Array<GameIdLedger>> {
    if (this.failure === 'getParticipants') {
      return Promise.reject(new Error('error'));
    }
    return super.getParticipants().then((participants) => participants
      .filter((entry) => !this.omittedParticipantGames.has(entry.gameId))
      .concat(this.extraParticipants));
  }

  override storeParticipants(entry: GameIdLedger): Promise<void> {
    this.storedParticipants.push(entry);
    this.omittedParticipantGames.delete(entry.gameId);
    return Promise.resolve();
  }
}

describe('GameLoader', () => {
  let instance: GameLoader;
  let database: TestDatabase;
  let game: Game;
  let clock: FakeClock;
  let botOptions: {startError?: Error};
  let botManager: ReturnType<typeof newBotManager>;

  beforeEach(() => {
    clock = new FakeClock();
    botOptions = {};
    botManager = newBotManager(botOptions);
    instance = GameLoader.newTestInstance(
      {sleepMillis: 0, evictMillis: 100, idleMillis: 1000, recentAccessMillis: 0, sweep: 'manual'},
      clock,
      botManager.manager,
      'test-server-id',
    );
    setTestGameLoader(instance);
    database = new TestDatabase();
    setTestDatabase(database);
    const player = TestPlayer.BLUE.newPlayer();
    const player2 = TestPlayer.RED.newPlayer();
    game = Game.newInstance('gameid', [player, player2], player.id, 'spectatorid');
    instance.resetForTesting();
  });
  afterEach(() => {
    restoreTestDatabase();
    restoreTestGameLoader();
  });

  it('uses shared instance', () => {
    expect(instance).to.eq(GameLoader.getInstance());
  });

  async function firstCard(players: number, options: {undoOption?: boolean, undoStepOption?: boolean}) {
    const [current, player] = testGame(players, options);
    current.generation = 2;
    current.phase = Phase.ACTION;
    const card = new OptimalAerobraking();
    player.cardsInHand.push(card);
    player.megaCredits = 51;
    await instance.add(current);
    player.takeAction();
    await current.saveGamePromise;

    const actions = cast(player.getWaitingFor(), OrOptions);
    const index = actions.options.findIndex((option) => option instanceof SelectProjectCardToPlay);
    const input = {type: 'or', index, response: {type: 'projectCard', card: card.name, payment: Payment.of({megacredits: 7})}} as const;
    return {current, player, card, input};
  }

  for (const {players, undoOption} of [
    {players: 1, undoOption: false},
    {players: 2, undoOption: false},
    {players: 2, undoOption: true},
  ]) {
    it(`restores a played card before the next action (players=${players}, undo=${undoOption})`, async () => {
      const {current, player, card, input} = await firstCard(players, {undoOption});
      player.process(input);
      await current.saveGamePromise;

      const loaded = await instance.getGame(current.id, /* forceLoad */ true);
      expect(loaded).not.eq(current);
      expect(loaded!.lastSaveId).eq(current.lastSaveId);
      const actor = loaded!.activePlayer;
      expect(actor.id).eq(player.id);
      expect(actor.megaCredits).eq(44);
      expect(actor.actionsTakenThisRound).eq(1);
      expect(actor.cardsInHand).is.empty;
      expect(actor.tableau.has(card.name)).is.true;
      const next = cast(actor.getWaitingFor(), OrOptions);
      expect(next.options.some((option) => option instanceof UndoActionOption)).eq(undoOption);
    });
  }

  it('keeps the first action and its undo journal across repeated reloads', async () => {
    const {current, player, input} = await firstCard(2, {undoStepOption: true});
    const entry = prepareActionReplayEntry(current, player.id, input);
    player.process(input);
    await current.saveGamePromise;
    recordAcceptedActionReplayEntry(current, entry!);
    let journal = snapshotFromActionReplayState(current.id, current.actionReplayState!);

    // Saving a game before attaching its journal clears the stored entries.
    const db: IDatabase = database;
    db.readReplayJournal = async () => journal;
    const save = db.saveGame.bind(db);
    db.saveGame = async (restoring) => {
      await save(restoring);
      if (!restoring.actionReplayState) {
        journal = undefined;
      }
    };

    for (let reload = 0; reload < 2; reload++) {
      const loaded = await instance.getGame(current.id, /* forceLoad */ true);
      await loaded!.saveGamePromise;
      expect(loaded!.actionReplayState?.entries).to.have.length(1);
      expect(loaded!.activePlayer.megaCredits).eq(44);
      expect(loaded!.lastSaveId).eq(current.lastSaveId);
    }
  });

  async function handoff(turnBasedGame = true, undoOption = true) {
    const [current, player, next] = testGame(2, {turnBasedGame, undoOption, undoStepOption: false});
    current.generation = 2;
    current.phase = Phase.ACTION;
    player.actionsTakenThisRound = 1;
    player.megaCredits = 29;
    const card = new OptimalAerobraking();
    player.cardsInHand.push(card);
    await instance.add(current);
    player.takeAction();
    await current.saveGamePromise;
    // The test database keeps live references. Freeze the pre-action log as a real save would.
    const saves = database.games.get(current.id)!;
    const root = current.lastSaveId - 1;
    saves[root] = JSON.parse(JSON.stringify(saves[root]));
    const actions = cast(player.getWaitingFor(), OrOptions);
    const index = actions.options.findIndex((option) => option instanceof SelectProjectCardToPlay);
    current.shadowInputSeq++;
    player.process({type: 'or', index, response: {type: 'projectCard', card: card.name, payment: Payment.of({megacredits: 7})}});
    await current.saveGamePromise;
    expect(current.activePlayer.id).eq(next.id);
    expect(player.megaCredits).eq(22);
    const undoId = Server.getPlayerModel(player).turnUndoId;
    const route = new RouteTestScaffolding();
    route.ctx.gameLoader = instance;
    route.url = '/reset?id=' + player.id + '&mode=handoff&turnUndoId=' + undoId;
    return {current, player, next, route, undoId, card};
  }

  it('restores just the last async action across reloads and accepts only one concurrent undo', async () => {
    const {current, player, next, route, undoId, card} = await handoff();
    expect(undoId).to.be.a('string');
    expect(Server.getPlayerModel(next).turnUndoId).eq(undefined);
    expect(Server.getPlayerModel(next).turnMayBeTakenBack).eq(true);
    const loaded = await instance.getGame(current.id, true);
    expect(loaded?.turnUndo?.id).eq(undoId);
    const responses = [new MockResponse(), new MockResponse()];
    await Promise.all(responses.map((response) => route.post(Reset.INSTANCE, response)));
    expect(responses.map((response) => response.statusCode).sort()).deep.eq([200, 400]);
    const restored = await instance.getGame(current.id, true);
    expect(restored?.activePlayer.id).eq(player.id);
    expect(restored?.activePlayer.megaCredits).eq(29);
    expect(restored?.activePlayer.actionsTakenThisRound).eq(1);
    expect(restored?.activePlayer.cardsInHand.map((c) => c.name)).to.include(card.name);
    expect(restored?.gameLog.some((entry) => entry.canceled)).eq(true);
    expect(restored?.turnUndo).eq(undefined);
    expect(restored?.undoCount).eq(1);
    expect(restored?.shadowInputSeq).eq(2);
    route.url = '/api/waitingfor?id=' + next.id + '&gameAge=' + current.gameAge + '&undoCount=0';
    const poll = new MockResponse();
    await route.get(ApiWaitingFor.INSTANCE, poll);
    expect(JSON.parse(poll.content).result).eq('REFRESH');
  });

  for (const [turnBasedGame, undoOption] of [[false, true], [true, false]]) {
    it('denies handoff undo for turnBasedGame=' + turnBasedGame + ', undo=' + undoOption, async () => {
      const {undoId, route} = await handoff(turnBasedGame, undoOption);
      expect(undoId).eq(undefined);
      const response = new MockResponse();
      await route.post(Reset.INSTANCE, response);
      expect(response.statusCode).eq(400);
    });
  }

  it('rejects a stale handoff and a request from the recipient', async () => {
    const {route, player, next, undoId} = await handoff();
    for (const [id, nonce] of [[player.id, 'stale'], [next.id, undoId]]) {
      route.url = '/reset?id=' + id + '&mode=handoff&turnUndoId=' + nonce;
      const response = new MockResponse();
      await route.post(Reset.INSTANCE, response);
      expect(response.statusCode).eq(400);
    }
    expect(Server.getPlayerModel(player).turnUndoId).eq(undoId);
  });

  it('rejects the next player’s in-flight input after the previous player reclaims the turn', async () => {
    const {route, next, player, current} = await handoff();
    const input = new RouteTestScaffolding();
    input.ctx.gameLoader = instance;
    input.url = '/player/input?id=' + next.id;
    const response = new MockResponse();
    const pending = input.post(PlayerInput.INSTANCE, response);
    const undo = new MockResponse();
    await route.post(Reset.INSTANCE, undo);
    expect(undo.statusCode).eq(200);
    const actions = cast(next.getWaitingFor(), OrOptions);
    const index = actions.options.findIndex((option) => option.title === 'Pass for this generation');
    input.req.emitString(JSON.stringify({type: 'or', index, response: {type: 'option'}}));
    input.req.emitter.emit('end');
    await pending;
    expect(response.statusCode).eq(400);
    expect((await instance.getGame(current.id))?.activePlayer.id).eq(player.id);
    expect(current.hasPassedThisActionPhase(next)).eq(false);
  });

  it('requires explicit confirmation when a take-back would undo a card draw', async () => {
    const {route, player, undoId} = await handoff();
    player.cardsInHand.push(new ArcticAlgae());
    const warning = new MockResponse();
    await route.post(Reset.INSTANCE, warning);
    expect(warning.statusCode).eq(400);
    expect(JSON.parse(warning.content).id).eq('#undo-revealed-hidden-information');
    expect(Server.getPlayerModel(player).turnUndoId).eq(undoId);
    route.url = '/reset?id=' + player.id + '&mode=handoff&turnUndoId=' + undoId + '&confirmHiddenInformation=true';
    const accepted = new MockResponse();
    await route.post(Reset.INSTANCE, accepted);
    expect(accepted.statusCode).eq(200);
  });

  it('closes the window when the next player acts, including when they pass', async () => {
    const {current, next, route, player} = await handoff();
    const actions = cast(next.getWaitingFor(), OrOptions);
    const index = actions.options.findIndex((option) => option.title === 'Pass for this generation');
    current.shadowInputSeq++;
    next.process({type: 'or', index, response: {type: 'option'}});
    await current.saveGamePromise;
    expect(Server.getPlayerModel(player).turnUndoId).eq(undefined);
    const response = new MockResponse();
    await route.post(Reset.INSTANCE, response);
    expect(response.statusCode).eq(400);
    expect(current.hasPassedThisActionPhase(next)).eq(true);
  });

  it('saves only the next player on handoff without undo', async () => {
    const [current, player, next] = testGame(2, {undoOption: false});
    current.generation = 2;
    current.phase = Phase.ACTION;
    player.actionsTakenThisRound = 1;
    player.takeAction();
    await current.saveGamePromise;
    const before = current.lastSaveId;

    const actions = cast(player.getWaitingFor(), OrOptions);
    const index = actions.options.findIndex((option) => option.title === 'End Turn');
    player.process({type: 'or', index, response: {type: 'option'}});
    await current.saveGamePromise;

    expect(current.lastSaveId).eq(before + 1);
    expect((await database.getGame(current.id)).activePlayer).eq(next.id);
  });

  it('allows saving the reinstated game after a cancelled reload', async () => {
    await instance.add(game);
    const replacement = Game.deserialize(game.serialize());
    await instance.add(replacement);
    expect(() => instance.saveGame(game)).to.throw('Game state changed');

    await instance.add(game);
    await instance.saveGame(game);
    expect(() => instance.saveGame(replacement)).to.throw('Game state changed');
  });

  it('retires the game instance it replaces', async () => {
    let retired = 0;
    game.players[0].retireTelegramTurnNotices = () => {
      retired++;
    };
    await instance.add(game);

    const player = TestPlayer.BLUE.newPlayer();
    const replacement = Game.newInstance('gameid', [player, TestPlayer.RED.newPlayer()], player.id, 'spectatorid');
    await instance.add(replacement);

    expect(retired).to.eq(1);
  });

  it('gets undefined when player does not exist', async () => {
    const game = await instance.getGame('player-doesnotexist');
    expect(game).is.undefined;
  });

  it('gets game when it exists in database', async () => {
    const game1 = await instance.getGame('gameid');
    expect(game1!.id).to.eq(game.id);
  });

  it('forgets a deleted game and its participants', async () => {
    await instance.add(game);
    expect(await instance.isCached('gameid')).is.true;
    expect((await instance.getIds()).map((entry) => entry.gameId)).include('gameid');

    await instance.deleteGame('gameid');

    expect(await instance.isCached('gameid')).is.false;
    expect(await instance.getGame('gameid')).is.undefined;
    expect(await instance.getGame(game.players[0].id)).is.undefined;
    expect((await instance.getIds()).map((entry) => entry.gameId)).not.include('gameid');
  });

  it('flushes pending saves', async () => {
    await instance.add(game);
    let resolveSave: () => void = () => {};
    game.saveGamePromise = new Promise<void>((resolve) => {
      resolveSave = resolve;
    });
    let flushed = false;
    const promise = instance.flush().then(() => {
      flushed = true;
    });
    await sleep(10);
    expect(flushed).is.false;

    resolveSave();
    await promise;
    expect(flushed).is.true;
  });

  it('rejects saves of a deleted game', async () => {
    await instance.deleteGame('gameid');
    expect(() => instance.saveGame(game)).to.throw('This game no longer exists');
  });

  it('shares preload reads only with the initial bot recovery pass', async () => {
    await instance.getIds();
    game.phase = Phase.ACTION;
    await database.saveGame(game);
    database.gameReads = 0;
    instance.resetForTesting();

    const restore = await instance.prepareBotRecovery();
    expect(restore()).deep.include({scanned: 1, started: 0, failed: 0});
    expect(database.gameReads).eq(1);

    game.botPlayerIds.add(game.players[0].id);
    await database.saveGame(game);
    const retry = await instance.prepareBotRecovery();
    expect(retry()).deep.include({scanned: 1, started: 1, failed: 0});
  });

  it('still inspects a bot game when the preload read failed', async () => {
    await instance.getIds();
    game.phase = Phase.ACTION;
    game.botPlayerIds.add(game.players[0].id);
    await database.saveGame(game);
    Object.assign(database, {getStartupGame: async () => {
      throw new Error('failed startup read');
    }});
    instance.resetForTesting();

    const restore = await instance.prepareBotRecovery();
    expect(restore()).deep.include({started: 1, failed: 0});
  });

  it('reconciles a persisted surrendered seat after restart', async () => {
    game.phase = Phase.ACTION;
    game.surrenderedPlayerIds.add(game.players[0].id);
    await database.saveGame(game);
    instance.resetForTesting();

    const restoreBots = await instance.prepareBotRecovery();
    const result = restoreBots();

    expect(result).deep.include({started: 1, alreadyActive: 0, failed: 0});
    expect(botManager.starts).deep.eq([{
      compatibility: {version: 1, unsupportedFeatures: []},
      gameId: game.id,
      playerId: game.players[0].id,
      serverId: 'test-server-id',
    }]);
  });

  it('does not duplicate an active surrendered bot', async () => {
    game.phase = Phase.ACTION;
    game.surrenderedPlayerIds.add(game.players[0].id);
    await database.saveGame(game);
    botManager.active.add(game.players[0].id);
    instance.resetForTesting();

    const restoreBots = await instance.prepareBotRecovery();
    const result = restoreBots();

    expect(result).deep.include({started: 0, alreadyActive: 1, failed: 0});
    expect(botManager.starts).is.empty;
  });

  it('reports unsupported saved games without launching a surrendered bot', async () => {
    game.phase = Phase.ACTION;
    game.gameOptions.expansions.sillyfication = true;
    game.surrenderedPlayerIds.add(game.players[0].id);
    await database.saveGame(game);
    instance.resetForTesting();
    const restoreBots = await instance.prepareBotRecovery();
    const result = restoreBots();
    expect(result).deep.include({started: 0, failed: 1});
    expect(botManager.starts).is.empty;
  });

  it('does not reconcile a finished game', async () => {
    game.phase = Phase.END;
    game.botPlayerIds.add(game.players[1].id);
    game.surrenderedPlayerIds.add(game.players[0].id);
    await database.saveGame(game);
    instance.resetForTesting();

    const restoreBots = await instance.prepareBotRecovery();
    const result = restoreBots();

    expect(result.started).eq(0);
    expect(botManager.starts).is.empty;
  });

  it('restores both original bot seats without a player request after restart', async () => {
    game.phase = Phase.ACTION;
    const ids = game.players.map((player) => player.id);
    game.setBotPlayerIds(ids);
    await database.saveGame(game);
    instance.resetForTesting();

    const restoreBots = await instance.prepareBotRecovery();
    expect(botManager.starts).is.empty;
    const result = restoreBots();

    expect(result).deep.include({started: 2, alreadyActive: 0, failed: 0});
    expect(botManager.starts.map((start) => start.playerId)).deep.eq(ids);
    expect(restoreBots()).deep.include({started: 0, alreadyActive: 2, failed: 0});
    await instance.getGame(game.id);
    expect(botManager.starts).to.have.length(2);
  });

  it('starts an overlapping original and surrendered seat only once, leaving the human alone', async () => {
    game.phase = Phase.ACTION;
    game.botPlayerIds.add(game.players[0].id);
    game.surrenderedPlayerIds.add(game.players[0].id);
    await database.saveGame(game);
    instance.resetForTesting();

    const restoreBots = await instance.prepareBotRecovery();
    const result = restoreBots();

    expect(result).deep.include({started: 1, alreadyActive: 0, failed: 0});
    expect(botManager.starts.map((start) => start.playerId)).deep.eq([game.players[0].id]);
  });

  it('reports a sanitized reconciliation failure', async () => {
    game.phase = Phase.ACTION;
    game.surrenderedPlayerIds.add(game.players[0].id);
    await database.saveGame(game);
    botOptions.startError = new Error('private spawn detail');
    instance.resetForTesting();

    const restoreBots = await instance.prepareBotRecovery();
    const result = restoreBots();

    expect(result.failed).eq(1);
    expect(result.started).eq(0);
  });

  it('gets no game when fails to deserialize from database', async () => {
    const originalDeserialize = Game.deserialize;
    Game.deserialize = () => {
      throw new Error('could not parse this');
    };
    try {
      const game1 = await instance.getGame('gameid');
      expect(game1).is.undefined;
    } finally {
      Game.deserialize = originalDeserialize;
    }
  });

  it('gets game when requested before database loaded', async () => {
    const game1 = instance.getGame('gameid');
    expect(game1).is.not.undefined;
  });

  it('gets player when requested before database loaded', async () => {
    const game1 = await instance.getGame(game.playersInGenerationOrder[0].id);
    expect(game1).is.not.undefined;
  });

  it('gets no game when game goes missing from database', async () => {
    const game1 = await instance.getGame('game-never');
    expect(game1).is.undefined;
    database.games.delete('gameid');
    const game2 = await instance.getGame('gameid');
    expect(game2).is.undefined;
  });

  it('gets player when it exists in database', async () => {
    const players = game.playersInGenerationOrder;
    const game1 = await instance.getGame(players[Math.floor(Math.random() * players.length)].id);
    expect(game1!.id).to.eq(game.id);
  });

  it('gets game when added and not in database', async () => {
    // Violating the readonly nature for this test. It ensures that no game with the specific ID is not in the loader.
    (game.id as GameId) = 'gameid-alpha';
    instance.add(game);
    const game1 = await instance.getGame('gameid-alpha');
    expect(game1!.id).to.eq('gameid-alpha');
  });

  it('gets player when added and not in database', async () => {
    const players = game.playersInGenerationOrder;
    instance.add(game);
    const game1 = await instance.getGame(players[Math.floor(Math.random() * players.length)]!.id);
    expect(game1).is.not.undefined;
    const list = await instance.getIds();
    expect(list).to.deep.eq(
      [{'gameId': 'gameid', 'participantIds': ['p-blue-id', 'p-red-id', 'spectatorid']}],
    );
  });

  it('loads values after error pulling game ids', async () => {
    database.failure = 'getParticipants';
    instance.resetForTesting();
    const game1 = await instance.getGame('gameid');
    expect(game1).is.undefined;
  });

  it('loads values when no game ids', async () => {
    database.games.delete('gameid');
    const game1 = await instance.getGame('gameid');
    expect(game1).is.undefined;
  });

  it('loads players that will never exist', async () => {
    const game1 = await instance.getGame('p-non-existent-id');
    expect(game1).is.undefined;
  });

  it('loads players available later', async () => {
    const game1 = await instance.getGame('gameid');
    expect(game1!.id).to.eq('gameid');
    const game2 = await GameLoader.getInstance().getGame(game.playersInGenerationOrder[0].id);
    expect(game2!.id).to.eq('gameid');
  });

  it('backfills missing participants during preload and exposes the game', async () => {
    await database.saveGame(game);
    database.omittedParticipantGames.add(game.id);
    instance.resetForTesting();

    const participantIds: Array<ParticipantId> = game.players.map((player) => player.id);
    if (game.spectatorId) {
      participantIds.push(game.spectatorId);
    }
    const expected = {gameId: game.id, participantIds};
    const list = await instance.getIds();
    expect(list).deep.eq([expected]);
    expect(database.storedParticipants).deep.include(expected);
  });

  it('ignores orphan participant entries during preload', async () => {
    database.extraParticipants = [
      {gameId: 'ghost-gameid', participantIds: ['p-ghost-id1', 'p-ghost-id2']},
    ];
    instance.resetForTesting();

    const list = await instance.getIds();
    expect(list).to.deep.eq([
      {gameId: 'gameid', participantIds: ['p-blue-id', 'p-red-id', 'spectatorid']},
    ]);

    const orphan = await instance.getGame('ghost-gameid');
    expect(orphan).is.undefined;
  });

  it('waits for games to finish loading', async () => {
    // Set up a clean number of games;
    database.games.delete('gameid');
    const numberOfGames = 10;
    for (let i = 0; i < numberOfGames; i++) {
      const player = new Player('name', 'blue', false, 0, 'p-' + i as PlayerId);
      Game.newInstance('game-' + i as GameId, [player], player.id, 'spectatorid');
    }
    database.getGameSleep = 500;
    instance.resetForTesting();
    const list = await instance.getIds();
    expect(list?.map((e) => e.gameId)).to.have.members([
      'game-0', 'game-1', 'game-2', 'game-3', 'game-4',
      'game-5', 'game-6', 'game-7', 'game-8', 'game-9',
    ]);
  });

  it('tracks last access time', async () => {
    // A game that isn't resident has no last-access time.
    expect(await instance.isCached('gameid')).is.false;
    expect(instance.idleTimeMillis('gameid')).is.undefined;

    // Loading the game records the access time.
    clock.millis = 1000;
    await instance.getGame('gameid');
    expect(await instance.isCached('gameid')).is.true;
    expect(instance.idleTimeMillis('gameid')).eq(0);

    // As time passes, the idle time grows.
    clock.millis = 1250;
    expect(instance.idleTimeMillis('gameid')).eq(250);

    // Accessing the resident game again resets the idle time.
    await instance.getGame('gameid');
    expect(instance.idleTimeMillis('gameid')).eq(0);

    // Evicting the game drops its last-access time.
    instance.mark('gameid');
    clock.millis = 4000; // advance well past evictMillis (100)
    instance.sweep();
    expect(await instance.isCached('gameid')).is.false;
    expect(instance.idleTimeMillis('gameid')).is.undefined;
  });

  it('reports idle times for resident games', async () => {
    // No resident games, no idle times.
    expect(GameLoader.getIdleTimes()).is.empty;

    // A resident game reports zero idle time when just accessed.
    clock.millis = 1000;
    await instance.getGame('gameid');
    expect(GameLoader.getIdleTimes()).deep.eq([0]);

    // The idle time grows with the clock.
    clock.millis = 1600;
    expect(GameLoader.getIdleTimes()).deep.eq([600]);

    // Evicted games drop out of the reported idle times.
    instance.mark('gameid');
    clock.millis = 4000;
    instance.sweep();
    expect(GameLoader.getIdleTimes()).is.empty;
  });

  it('evicts finished game', async () => {
    const ids = await instance.getIds();
    expect(ids).deep.eq(
      [{
        'gameId': 'gameid',
        'participantIds': [
          'p-blue-id',
          'p-red-id',
          'spectatorid',
        ],
      }],
    );
    instance.resetForTesting();
    expect(await instance.isCached('gameid')).is.false;
    await instance.getGame('gameid');
    expect(await instance.isCached('gameid')).is.true;

    // In beforeEach, eviction time is 100ms.

    clock.millis = 5;
    instance.mark('gameid');
    instance.sweep();
    expect(await instance.isCached('gameid')).is.true;

    clock.millis = 104;
    instance.sweep();
    expect(await instance.isCached('gameid')).is.true;

    clock.millis = 105;
    instance.sweep();
    expect(await instance.isCached('gameid')).is.false;
  });

  it('sweep unloads games that are due for eviction', async () => {
    await instance.getGame('gameid');
    expect(await instance.isCached('gameid')).is.true;

    // Nothing is scheduled, so a sweep leaves the game resident.
    instance.sweep();
    expect(await instance.isCached('gameid')).is.true;

    instance.mark('gameid');
    clock.millis = 200; // advance past evictMillis (100)
    instance.sweep();

    // The game is unloaded from memory; it will lazily reload from the DB.
    expect(await instance.isCached('gameid')).is.false;
  });

  // Idle eviction only targets solo games; the shared `gameid` is multiplayer.
  function addSoloGame(id: GameId): void {
    const soloPlayer = new Player('solo', 'blue', false, 0, ('p-' + id) as PlayerId);
    Game.newInstance(id, [soloPlayer], soloPlayer.id, ('s' + id) as SpectatorId);
  }

  it('evicts a solo game idle past the threshold', async () => {
    addSoloGame('gsolo');
    instance.resetForTesting();

    clock.millis = 1000;
    await instance.getGame('gsolo');
    expect(await instance.isCached('gsolo')).is.true;

    // Idle for exactly idleMillis (1000) is not past the threshold.
    clock.millis = 2000;
    instance.sweep();
    expect(await instance.isCached('gsolo')).is.true;

    // One millisecond more and it's evicted.
    clock.millis = 2001;
    instance.sweep();
    expect(await instance.isCached('gsolo')).is.false;
  });

  it('keeps a solo game accessed within the threshold', async () => {
    addSoloGame('gsolo');
    instance.resetForTesting();

    clock.millis = 1000;
    await instance.getGame('gsolo');

    clock.millis = 1500; // idle 500ms, under idleMillis (1000)
    instance.sweep();
    expect(await instance.isCached('gsolo')).is.true;
  });

  it('accessing a solo game resets its idle time', async () => {
    addSoloGame('gsolo');
    instance.resetForTesting();

    clock.millis = 1000;
    await instance.getGame('gsolo');

    // Nearly idle, then accessed again, which resets the idle clock.
    clock.millis = 1900;
    await instance.getGame('gsolo');

    clock.millis = 2800; // 900ms since the last access, still under the threshold
    instance.sweep();
    expect(await instance.isCached('gsolo')).is.true;
  });

  it('does not evict idle games when idle eviction is disabled', async () => {
    addSoloGame('gsolo');
    const noIdle = GameLoader.newTestInstance({sleepMillis: 0, evictMillis: 100, idleMillis: 0, recentAccessMillis: 0, sweep: 'manual'}, clock);
    noIdle.resetForTesting();

    clock.millis = 1000;
    await noIdle.getGame('gsolo');

    clock.millis = 100000; // far past any threshold
    noIdle.sweep();
    expect(await noIdle.isCached('gsolo')).is.true;
  });

  it('does not idle-evict a solo game that is not abandoned', async () => {
    addSoloGame('gsolo');
    instance.resetForTesting();

    clock.millis = 1000;
    const loaded = await instance.getGame('gsolo');
    loaded!.lastSaveId = 4; // more than MAX_SAVES_FOR_IDLE_EVICTION (3)

    clock.millis = 100000; // far past the idle threshold
    instance.sweep();
    expect(await instance.isCached('gsolo')).is.true;
  });

  it('does not idle-evict a multiplayer game', async () => {
    clock.millis = 1000;
    await instance.getGame('gameid'); // gameid is a 2-player game

    clock.millis = 100000; // far past the idle threshold
    instance.sweep();
    expect(await instance.isCached('gameid')).is.true;
  });

  it('trims the log of a multiplayer game idle past the threshold', async () => {
    clock.millis = 1000;
    const loaded = await instance.getGame('gameid'); // gameid is a 2-player game
    expect(loaded!.gameLog.length).is.greaterThan(0);

    // Idle for exactly idleMillis (1000) is not past the threshold.
    clock.millis = 2000;
    instance.sweep();
    expect(loaded!.gameLog.length).is.greaterThan(0);

    // One millisecond more and the log is trimmed, but the game stays resident.
    clock.millis = 2001;
    instance.sweep();
    expect(await instance.isCached('gameid')).is.true;
    expect(loaded!.gameLog.length).eq(0);
  });

  it('restores a trimmed log from the database on next access', async () => {
    clock.millis = 1000;
    const loaded = await instance.getGame('gameid');
    const originalLog = [...loaded!.gameLog];
    expect(originalLog.length).is.greaterThan(0);

    clock.millis = 2001;
    instance.sweep();
    expect(loaded!.gameLog.length).eq(0);

    // Accessing the resident game reloads its log from the database.
    const reloaded = await instance.getGame('gameid');
    expect(reloaded).to.eq(loaded); // same resident object
    expect(reloaded!.gameLog).deep.eq(originalLog);
  });

  it('does not trim logs when idle eviction is disabled', async () => {
    const noIdle = GameLoader.newTestInstance({sleepMillis: 0, evictMillis: 100, idleMillis: 0, recentAccessMillis: 0, sweep: 'manual'}, clock);
    noIdle.resetForTesting();

    clock.millis = 1000;
    const loaded = await noIdle.getGame('gameid');
    expect(loaded!.gameLog.length).is.greaterThan(0);

    clock.millis = 100000; // far past any threshold
    noIdle.sweep();
    expect(loaded!.gameLog.length).is.greaterThan(0);
  });

  it('does not trim the log of a game evicted in the same sweep', async () => {
    addSoloGame('gsolo');
    instance.resetForTesting();

    clock.millis = 1000;
    const loaded = await instance.getGame('gsolo');
    expect(loaded!.gameLog.length).is.greaterThan(0);

    // Past the idle threshold: a solo game is fully evicted, not log-trimmed.
    clock.millis = 2001;
    instance.sweep();
    expect(await instance.isCached('gsolo')).is.false;
    // The evicted object keeps its own log; it will reload wholesale from the DB.
    expect(loaded!.gameLog.length).is.greaterThan(0);
  });

  it('accessing a game resets its idle time so the log is not trimmed', async () => {
    clock.millis = 1000;
    const loaded = await instance.getGame('gameid');

    // Nearly idle, then accessed again, which resets the idle clock.
    clock.millis = 1900;
    await instance.getGame('gameid');

    clock.millis = 2800; // 900ms since the last access, still under the threshold
    instance.sweep();
    expect(loaded!.gameLog.length).is.greaterThan(0);
  });

  it('restoreGameAt', async () => {
    game.generation = 12;
    game.save();

    expect(game.lastSaveId).eq(2);

    game.generation = 13;
    game.save();

    expect(game.lastSaveId).eq(3);
    game.save();

    game.generation = 14;
    expect(game.lastSaveId).eq(4);

    expect(await database.getSaveIds(game.id)).deep.eq([0, 1, 2, 3]);

    const newGame = await instance.restoreGameAt(game.id, 2);

    expect(newGame.generation).eq(13);
    // This may seem strange, but what's happening is that the save id is
    // incremented at the end of save(). It loads #2, and increments.
    expect(newGame.lastSaveId).eq(3);
    expect(await database.getSaveIds(game.id)).deep.eq([0, 1, 2]);
  });

  it('getGameAt loads a saved version without restoring it', async () => {
    game.generation = 12;
    game.save();
    await game.saveGamePromise;

    game.generation = 13;
    game.save();
    await game.saveGamePromise;
    await instance.add(game);

    const savedGame = await instance.getGameAt(game.id, 1);
    const currentGame = await instance.getGame(game.id);

    expect(savedGame.generation).eq(12);
    expect(currentGame!.generation).eq(13);
    expect(await database.getSaveIds(game.id)).deep.eq([0, 1, 2]);
  });

  it('restoreGameAt appends canceled log messages from the restored action', async () => {
    game.gameLog.length = 0;
    game.gameAge = 0;
    game.log('Generation ${0}', (b) => b.forNewGeneration().number(1));
    game.log('Kept action');
    game.save();
    await game.saveGamePromise;
    const saves = database.games.get(game.id)!;
    saves[1] = JSON.parse(JSON.stringify(saves[1]));

    game.log('Canceled action');
    game.save();
    await game.saveGamePromise;
    await instance.add(game);

    const newGame = await instance.restoreGameAt(game.id, 1);

    expect(newGame.gameLog.map((message) => message.message)).deep.eq([
      'Generation ${0}',
      'Kept action',
      'Canceled action',
    ]);
    expect(newGame.gameLog[2].canceled).eq(true);
    expect(newGame.gameAge).eq(3);
  });

  it('saveGame', async () => {
    game.generation = 12;
    instance.saveGame(game);

    expect(game.lastSaveId).eq(2);

    game.generation = 13;
    instance.saveGame(game);

    expect(await database.getSaveIds(game.id)).deep.eq([0, 1, 2]);
  });


  it('saveGame, already deleted', async () => {
    game.generation = 12;
    instance.saveGame(game);

    expect(game.lastSaveId).eq(2);

    game.generation = 13;
    instance.saveGame(game);

    database.markFinished(game.id);
    database.compressCompletedGames();
  });

  it('completeGame', () => {

  });

  it('does not evict a recently accessed game', async () => {
    const recent = GameLoader.newTestInstance({sleepMillis: 0, evictMillis: 100, idleMillis: 1000, recentAccessMillis: 1000, sweep: 'manual'}, clock);
    clock.millis = 1000;
    await recent.getGame('gameid');
    recent.mark('gameid');

    clock.millis = 1999; // past evictMillis, but still within recentAccessMillis
    recent.sweep();
    expect(await recent.isCached('gameid')).is.true;

    clock.millis = 2000;
    recent.sweep();
    expect(await recent.isCached('gameid')).is.false;
  });
});
