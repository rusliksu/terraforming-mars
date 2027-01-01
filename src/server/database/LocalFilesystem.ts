import {GameIdLedger, IDatabase} from './IDatabase';
import {IGame, Score} from '../IGame';
import {GameOptions} from '../game/GameOptions';
import {GameId, isGameId, ParticipantId} from '../../common/Types';
import {SerializedGame} from '../SerializedGame';
import {Dirent, existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync} from 'fs';
import {Session, SessionId} from '../auth/Session';
import {toID} from '../../common/utils/utils';
import {assertSaveIdWithinLimit, resolveMaxSavesPerGame} from './HistoryLimits';
import {ReplayJournalSnapshot} from './ReplayJournal';
import {MapLibraryEntry, MapLibraryEntryId, MapLibraryStatus} from '../../common/boards/MapLibraryEntry';
import {CustomCardLibraryEntry, CustomCardEntryId, CustomCardStatus} from '../../common/cards/CustomCardLibraryEntry';
import {LocalFilesystemAccountStore} from '@/server/database/LocalFilesystemAccountStore';

const path = require('path');
const defaultDbFolder = path.resolve(process.cwd(), './db/files');

export class LocalFilesystem implements IDatabase {
  protected readonly dbFolder: string;
  private readonly historyFolder: string;
  private readonly completedFolder: string;
  private readonly sessionsFolder: string;
  private readonly mapLibraryFolder: string;
  private readonly customCardLibraryFolder: string;
  public readonly accounts: LocalFilesystemAccountStore;
  public static quiet: boolean = false;

  constructor(dbFolder: string = defaultDbFolder, private readonly maxSavesPerGame: number = resolveMaxSavesPerGame()) {
    this.dbFolder = dbFolder;
    this.historyFolder = path.resolve(dbFolder, 'history');
    this.completedFolder = path.resolve(dbFolder, 'completed');
    this.sessionsFolder = path.resolve(dbFolder, 'sessions');
    this.mapLibraryFolder = path.resolve(dbFolder, 'maplibrary');
    this.customCardLibraryFolder = path.resolve(dbFolder, 'customcardlibrary');
    this.accounts = new LocalFilesystemAccountStore(dbFolder);
  }

  public initialize(): Promise<void> {
    console.log(`Starting local database at ${this.dbFolder}`);
    const dirs = [this.dbFolder, this.historyFolder, this.completedFolder, this.sessionsFolder, this.mapLibraryFolder, this.customCardLibraryFolder];
    for (const folder of dirs) {
      if (!existsSync(folder)) {
        mkdirSync(folder);
      }
    }
    this.accounts.initialize();
    return Promise.resolve();
  }

  private filename(gameId: GameId): string {
    return path.resolve(this.dbFolder, `${gameId}.json`);
  }

  private historyFilename(gameId: GameId, saveId: number) {
    const saveIdString = saveId.toString().padStart(5, '0');
    return path.resolve(this.historyFolder, `${gameId}-${saveIdString}.json`);
  }

  private completedFilename(gameId: GameId) {
    return path.resolve(this.completedFolder, `${gameId}.json`);
  }

  private sessionFilename(sessionId: SessionId) {
    return path.resolve(this.sessionsFolder, `${sessionId}.json`);
  }

  private mapLibraryFilename(id: MapLibraryEntryId) {
    return path.resolve(this.mapLibraryFolder, `${id}.json`);
  }

  private customCardLibraryFilename(id: CustomCardEntryId) {
    return path.resolve(this.customCardLibraryFolder, `${id}.json`);
  }

  public deleteGame(gameId: GameId): Promise<void> {
    for (const file of [this.filename(gameId), this.completedFilename(gameId)]) {
      if (existsSync(file)) {
        unlinkSync(file);
      }
    }
    for (const entry of readdirSync(this.historyFolder)) {
      if (entry.startsWith(`${gameId}-`) && entry.endsWith('.json')) {
        unlinkSync(path.resolve(this.historyFolder, entry));
      }
    }
    return Promise.resolve();
  }

  deleteOrphanParticipants(): Promise<number> {
    // Participants are derived from the game files, so orphan rows cannot exist here.
    return Promise.resolve(0);
  }

  readReplayJournal(_gameId: GameId): Promise<ReplayJournalSnapshot | undefined> {
    // The filesystem backend stores games only; step-undo journals are not persisted here.
    return Promise.resolve(undefined);
  }

  writeReplayJournal(_snapshot: ReplayJournalSnapshot): Promise<void> {
    return Promise.resolve();
  }

  clearReplayJournal(_gameId: GameId): Promise<void> {
    return Promise.resolve();
  }

  saveGame(game: IGame): Promise<void> {
    console.log(`saving ${game.id} at position ${game.lastSaveId}`);
    assertSaveIdWithinLimit(game.lastSaveId, this.maxSavesPerGame);
    this.saveSerializedGame(game.serialize());
    game.lastSaveId++;
    return Promise.resolve();
  }

  saveSerializedGame(serializedGame: SerializedGame): void {
    assertSaveIdWithinLimit(serializedGame.lastSaveId, this.maxSavesPerGame);
    const text = JSON.stringify(serializedGame, null, 2);
    writeFileSync(this.filename(serializedGame.id), text);
    writeFileSync(this.historyFilename(serializedGame.id, serializedGame.lastSaveId), text);
  }

  getGame(gameId: GameId): Promise<SerializedGame> {
    try {
      console.log(`Loading ${gameId}`);
      const text = readFileSync(this.filename(gameId));
      const serializedGame = JSON.parse(text.toString());
      return Promise.resolve(serializedGame);
    } catch (e) {
      const error = e instanceof Error ? e : new Error(String(e));
      throw error;
    }
  }

  async getGameId(participantId: ParticipantId): Promise<GameId> {
    const participants = await this.getParticipants();
    for (const entry of participants) {
      if (entry.participantIds.includes(participantId)) {
        return entry.gameId;
      }
    }
    throw new Error(`participant id ${participantId} not found`);
  }

  getSaveIds(gameId: GameId): Promise<Array<number>> {
    const results: Array<number> = [];
    const entries = readdirSync(this.historyFolder, {withFileTypes: true});
    for (const dirent of entries) {
      if (dirent.name.startsWith(gameId + '-') && dirent.isFile()) {
        const match = dirent.name.match(/(.*)-(.*).json/);
        if (match !== null) {
          const saveIdAsString = match[2];
          results.push(Number(saveIdAsString));
        }
      }
    }
    return Promise.resolve(results);
  }

  getGameVersion(gameId: GameId, saveId: number): Promise<SerializedGame> {
    try {
      if (!LocalFilesystem.quiet) {
        console.log(`Loading ${gameId} at ${saveId}`);
      }
      const text = readFileSync(this.historyFilename(gameId, saveId));
      const serializedGame = JSON.parse(text.toString());
      return Promise.resolve(serializedGame);
    } catch (e) {
      console.log(e);
      return Promise.reject(new Error(`Game ${gameId} not found at save_id ${saveId}`));
    }
  }

  async getPlayerCount(gameId: GameId): Promise<number> {
    const gameIds = await this.getGameIds();
    const found = gameIds.find((gId) => gId === gameId && existsSync(this.historyFilename(gameId, 0)));
    if (found === undefined) {
      throw new Error(`${gameId} not found`);
    }
    const text = readFileSync(this.historyFilename(gameId, 0));
    const serializedGame = JSON.parse(text.toString()) as SerializedGame;
    return serializedGame.players.length;
  }

  getGameIds(): Promise<Array<GameId>> {
    const gameIds: Array<GameId> = [];

    readdirSync(this.dbFolder, {withFileTypes: true}).forEach((dirent: Dirent) => {
      const gameId = this.asGameId(dirent);
      if (gameId !== undefined) {
        gameIds.push(gameId);
      }
    });
    return Promise.resolve(gameIds);
  }

  saveGameResults(gameId: GameId, players: number, generations: number, gameOptions: GameOptions, scores: Array<Score>): void {
    const obj = {gameId, players, generations, gameOptions, scores};
    const text = JSON.stringify(obj, null, 2);
    writeFileSync(this.completedFilename(gameId), text);
  }

  markFinished(_gameId: GameId): Promise<void> {
    // Not implemented here.
    return Promise.resolve();
  }

  purgeUnfinishedGames(): Promise<Array<GameId>> {
    // Not implemented.
    return Promise.resolve([]);
  }

  compressCompletedGames(): Promise<unknown> {
    // Not implemented.
    return Promise.resolve();
  }

  deleteGameNbrSaves(gameId: GameId, rollbackCount: number): Promise<void> {
    if (rollbackCount <= 0) {
      console.error(`invalid rollback count for ${gameId}: ${rollbackCount}`);
      // Should this be an error?
      return Promise.resolve();
    }

    return this.getSaveIds(gameId).then((saveIds) => {
      const versionsToDelete = saveIds.slice(-rollbackCount);
      for (const version of versionsToDelete) {
        this.deleteVersion(gameId, version);
      }
      return undefined;
    });
  }

  public stats(): Promise<{[key: string]: string | number}> {
    return Promise.resolve({
      type: 'Local Filesystem',
      path: this.dbFolder.toString(),
      history_path: this.historyFolder.toString(),
    });
  }

  public storeParticipants(_entry: GameIdLedger): Promise<void> {
    // Not necessary.
    return Promise.resolve();
  }

  private asGameId(dirent: Dirent): GameId | undefined {
    if (!dirent.isFile()) {
      return undefined;
    }
    const re = /(.*).json/;
    const result = dirent.name.match(re);
    if (result === null) {
      return undefined;
    }
    return isGameId(result[1]) ? result[1] : undefined;
  }

  public getParticipants(): Promise<Array<GameIdLedger>> {
    const gameIds: Array<GameIdLedger> = [];
    const entries = readdirSync(this.dbFolder, {withFileTypes: true});
    for (const dirent of entries) {
      const gameId = this.asGameId(dirent);
      if (gameId !== undefined) {
        try {
          const text = readFileSync(this.filename(gameId));
          const game: SerializedGame = JSON.parse(text.toString());
          const participantIds: Array<ParticipantId> = game.players.map(toID);
          if (game.spectatorId) {
            participantIds.push(game.spectatorId);
          }
          gameIds.push({gameId, participantIds});
        } catch (e) {
          console.error(`While reading ${gameId} `, e);
        }
      }
    }
    return Promise.resolve(gameIds);
  }

  createSession(session: Session): Promise<void> {
    const text = JSON.stringify(session, null, 2);
    writeFileSync(this.sessionFilename(session.id), text);
    return Promise.resolve();
  }
  deleteSession(sessionId: SessionId): Promise<void> {
    unlinkSync(this.sessionFilename(sessionId));
    return Promise.resolve();
  }
  async deleteExpiredSessions(): Promise<number> {
    let deleted = 0;
    const now = Date.now();
    for (const dirent of readdirSync(this.sessionsFolder, {withFileTypes: true})) {
      if (!dirent.isFile() || !dirent.name.endsWith('.json')) {
        continue;
      }
      const filename = path.resolve(this.sessionsFolder, dirent.name);
      try {
        const session: Session = JSON.parse(readFileSync(filename).toString());
        if (session.expirationTimeMillis <= now) {
          await this.deleteSession(session.id);
          deleted++;
        }
      } catch (e) {
        // A corrupt session file can never be pruned, so it has to be skipped rather than
        // allowed to abort the sweep over every other file.
        console.error(`While pruning ${dirent.name} `, e);
      }
    }
    return deleted;
  }

  getSessions(): Promise<Array<Session>> {
    const sessions: Array<Session> = [];
    const now = Date.now();
    const entries = readdirSync(this.sessionsFolder, {withFileTypes: true});
    for (const dirent of entries) {
      if (dirent.isFile() && dirent.name.endsWith('.json')) {
        try {
          const text = readFileSync(this.sessionsFolder + '/' + dirent.name);
          const session: Session = JSON.parse(text.toString());
          if (session.expirationTimeMillis > now) {
            sessions.push(session);
          }
        } catch (e) {
          console.error(`While reading ${dirent.name} `, e);
        }
      }
    }
    return Promise.resolve(sessions);
  }

  private deleteVersion(gameId: GameId, version: number) {
    unlinkSync(this.historyFilename(gameId, version));
  }

  listMapLibraryEntries(): Promise<Array<MapLibraryEntry>> {
    const entries: Array<MapLibraryEntry> = [];
    const dirents = readdirSync(this.mapLibraryFolder, {withFileTypes: true});
    for (const dirent of dirents) {
      if (dirent.isFile() && dirent.name.endsWith('.json')) {
        try {
          const text = readFileSync(this.mapLibraryFolder + '/' + dirent.name);
          entries.push(JSON.parse(text.toString()));
        } catch (e) {
          console.error(`While reading ${dirent.name} `, e);
        }
      }
    }
    entries.sort((a, b) => b.createdAt - a.createdAt);
    return Promise.resolve(entries);
  }

  getMapLibraryEntry(id: MapLibraryEntryId): Promise<MapLibraryEntry | undefined> {
    const file = this.mapLibraryFilename(id);
    if (!existsSync(file)) {
      return Promise.resolve(undefined);
    }
    const text = readFileSync(file);
    return Promise.resolve(JSON.parse(text.toString()));
  }

  insertMapLibraryEntry(entry: MapLibraryEntry): Promise<void> {
    writeFileSync(this.mapLibraryFilename(entry.id), JSON.stringify(entry, null, 2));
    return Promise.resolve();
  }

  async setMapLibraryEntryStatus(id: MapLibraryEntryId, status: MapLibraryStatus): Promise<void> {
    const entry = await this.getMapLibraryEntry(id);
    if (entry === undefined) {
      throw new Error(`map library entry ${id} not found`);
    }
    entry.status = status;
    writeFileSync(this.mapLibraryFilename(id), JSON.stringify(entry, null, 2));
  }

  deleteMapLibraryEntry(id: MapLibraryEntryId): Promise<void> {
    const file = this.mapLibraryFilename(id);
    if (existsSync(file)) {
      unlinkSync(file);
    }
    return Promise.resolve();
  }

  listCustomCardLibraryEntries(): Promise<Array<CustomCardLibraryEntry>> {
    const entries: Array<CustomCardLibraryEntry> = [];
    const dirents = readdirSync(this.customCardLibraryFolder, {withFileTypes: true});
    for (const dirent of dirents) {
      if (dirent.isFile() && dirent.name.endsWith('.json')) {
        try {
          const text = readFileSync(this.customCardLibraryFolder + '/' + dirent.name);
          entries.push(JSON.parse(text.toString()));
        } catch (e) {
          console.error(`While reading ${dirent.name} `, e);
        }
      }
    }
    entries.sort((a, b) => b.createdAt - a.createdAt);
    return Promise.resolve(entries);
  }

  getCustomCardLibraryEntry(id: CustomCardEntryId): Promise<CustomCardLibraryEntry | undefined> {
    const file = this.customCardLibraryFilename(id);
    if (!existsSync(file)) {
      return Promise.resolve(undefined);
    }
    const text = readFileSync(file);
    return Promise.resolve(JSON.parse(text.toString()));
  }

  insertCustomCardLibraryEntry(entry: CustomCardLibraryEntry): Promise<void> {
    writeFileSync(this.customCardLibraryFilename(entry.id), JSON.stringify(entry, null, 2));
    return Promise.resolve();
  }

  async setCustomCardLibraryEntryStatus(id: CustomCardEntryId, status: CustomCardStatus): Promise<void> {
    const entry = await this.getCustomCardLibraryEntry(id);
    if (entry === undefined) {
      throw new Error(`custom card library entry ${id} not found`);
    }
    entry.status = status;
    writeFileSync(this.customCardLibraryFilename(id), JSON.stringify(entry, null, 2));
  }

  updateCustomCardLibraryEntry(id: CustomCardEntryId, entry: CustomCardLibraryEntry): Promise<void> {
    writeFileSync(this.customCardLibraryFilename(id), JSON.stringify(entry, null, 2));
    return Promise.resolve();
  }

  deleteCustomCardLibraryEntry(id: CustomCardEntryId): Promise<void> {
    const file = this.customCardLibraryFilename(id);
    if (existsSync(file)) {
      unlinkSync(file);
    }
    return Promise.resolve();
  }
}
