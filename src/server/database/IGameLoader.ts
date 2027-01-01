import {IGame} from '../IGame';
import {PlayerId, GameId, SpectatorId} from '../../common/Types';
import {GameIdLedger} from './IDatabase';

/**
 * Loads games from javascript memory or database
 * Loads games from database sequentially as needed
 */
export interface IGameLoader {
  add(game: IGame): Promise<void>;
  getIds(): Promise<Array<GameIdLedger>>;
  /** True when the game `gameId` is loaded in memory. */
  isCached(gameId: GameId): Promise<boolean>;
  /**
   * Fetches a game from the GameLoader cache.
   *
   * @param {GameId | PlayerId | SpectatorId} id the id of the game to retrieve, or
   * one of its player ids, or its spectator id.
   * @param {boolean} forceLoad (default is false.) When true always load from the database,
   * which refreshes the cache. This should never be true during an active game except when
   * doing an administrative rollback. Don't even make this true for normal game undos.
   * That's what `restoreGameAt` is for.
   */
  getGame(id: GameId | PlayerId | SpectatorId, forceLoad?: boolean): Promise<IGame | undefined>;
  /**
   * Loads a game at a specific saved version without changing cache or deleting
   * later saves. Use this to validate whether a restore is allowed.
   *
   * @param {GameId} gameId the id of the game to retrieve
   * @param {number} saveId the save id to load
   */
  getGameAt(gameId: GameId, saveId: number): Promise<IGame>;
  /**
   * Loads the requested saved version, or the nearest earlier version when the
   * requested save id is missing.
   *
   * @param {GameId} gameId the id of the game to retrieve
   * @param {number} saveId the preferred save id to load
   */
  getGameAtOrBefore(gameId: GameId, saveId: number): Promise<IGame>;
  /**
   * Reload a game at a specific version, deleting all versions ahead of it.
   *
   * @param {GameId} gameId the id of the game to retrieve
   * @param {number} saveId the save id to load
   * @param turnUndo Requires an exact checkpoint and the same unanswered async turn.
   */
  restoreGameAt(gameId: GameId, saveId: number, turnUndo?: {current: IGame, hidden: boolean}): Promise<IGame>;
  /**
   * Mark a game to be purged from the cache. It will be
   * purged a a future call to `sweep`.
   *
   * @param {GameId} gameId the game to be removed from the cache. Only call this for completed games.
   */
  mark(gameId: GameId): void;

  /**
   * Invalidates the in-memory copy of a game that was deleted from the database:
   * the cache drops it and its participant ids, and later saves are rejected.
   * The caller is responsible for deleting the game's rows from the database.
   */
  deleteGame(gameId: GameId): Promise<void>;

  /** Waits for the pending save of every resident game; used by the shutdown drain. */
  flush(): Promise<void>;

  /**
   * Saves a game (but takes into account that the game might have already been purged.)
   *
   * Do not call IDatabase.saveGame directly in a running system.
   */
  saveGame(game: IGame): Promise<void>;
  completeGame(game: IGame): Promise<void>;
  maintenance(): Promise<void>;
}
