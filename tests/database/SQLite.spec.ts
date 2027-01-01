import {describeDatabaseSuite} from './databaseSuite';
import {IGame} from '../../src/server/IGame';
import {IN_MEMORY_SQLITE_PATH, SQLite} from '../../src/server/database/SQLite';
import {GameId} from '../../src/common/Types';
import {RunResult} from 'better-sqlite3';
import {ITestDatabase, Status} from './ITestDatabase';
import {Game} from '../../src/server/Game';
import {GameLoader} from '../../src/server/database/GameLoader';
import {TestPlayer} from '../TestPlayer';
import {FakeClock} from '../common/FakeClock';
import {expect} from 'chai';

class TestSQLite extends SQLite implements ITestDatabase {
  public lastSaveGamePromise: Promise<void> = Promise.resolve();

  constructor() {
    super(IN_MEMORY_SQLITE_PATH, true);
  }

  public get database() {
    return this.db;
  }

  public override saveGame(game: IGame): Promise<void> {
    this.lastSaveGamePromise = super.saveGame(game);
    return this.lastSaveGamePromise;
  }

  public async status(gameId: GameId): Promise<Status> {
    const rows = await this.asyncAll<{status: string}>('SELECT DISTINCT status FROM games WHERE game_id = ? ORDER BY save_id DESC LIMIT 1', [gameId]);
    const statusText = rows[0].status;

    if (statusText === 'running' || statusText === 'finished') {
      return statusText;
    }
    throw new Error('Invalid status for ' + gameId + ': ' + statusText);
  }

  async completedTime(gameId: GameId): Promise<number | undefined> {
    const row = await this.asyncGet<{completed_time: number}>('SELECT completed_time FROM completed_game WHERE game_id = $1', [gameId]);
    return row!.completed_time;
  }

  setCompletedTime(gameId: GameId, timestampSeconds: number): Promise<RunResult> {
    return this.asyncRun('UPDATE completed_game SET completed_time = to_timestamp(?) WHERE game_id = ?', [timestampSeconds, gameId]);
  }

  setSaveCreatedTime(gameId: GameId, saveId: number, timestampSeconds: number): Promise<RunResult> {
    return this.asyncRun('UPDATE games SET created_time = ? WHERE game_id = ? AND save_id = ?', [timestampSeconds, gameId, saveId]);
  }
}

describeDatabaseSuite({
  name: 'SQLite',
  constructor: () => new TestSQLite(),
  omit: {
    accounts: true,
    markFinished: true,
  },
  stats: {
    type: 'SQLite',
    path: ':memory:',
    size_bytes: -1,
  },
  otherTests: (dbFactory) => {
    it('projects only the latest participant and bot fields during startup', async () => {
      const db = dbFactory();
      const insert = db.database.prepare('INSERT INTO games (game_id, save_id, game) VALUES (?, ?, ?)');
      const original = {players: [{id: 'p-old'}], phase: 'action', spectatorId: 's-old'};
      insert.run('g-import', 4, JSON.stringify(original));
      const first = await db.getStartupGame('g-import');
      expect(first.players.map((player) => player.id)).deep.eq(['p-old']);
      expect(first.botPlayerIds).is.undefined;
      expect(first.surrenderedPlayerIds).is.undefined;

      const latest = {
        players: [{id: 'p-new'}, {id: 'p-other'}], spectatorId: 's-new', phase: 'action',
        botPlayerIds: ['p-new'], surrenderedPlayerIds: ['p-other'],
      };
      insert.run('g-import', 7, JSON.stringify({...latest, gameLog: [{message: 'not needed at startup'}]}));
      expect(await db.getStartupGame('g-import')).deep.eq(latest);
    });

    it('restoreGameAt loads the latest remaining save when the target save id is missing', async () => {
      const db = dbFactory();
      const loader = GameLoader.newTestInstance({sleepMillis: 0, evictMillis: 100, idleMillis: 0, recentAccessMillis: 0, sweep: 'manual'}, new FakeClock());
      const player = TestPlayer.BLACK.newPlayer();
      const game = Game.newInstance('game-skipped-save-id', [player], player, 'spectatorid');

      await db.lastSaveGamePromise;
      game.generation = 2;
      await db.saveGame(game);
      game.generation = 3;
      await db.saveGame(game);
      game.generation = 4;
      await db.saveGame(game);
      db.database.prepare('DELETE FROM games WHERE game_id = ? AND save_id = ?').run(game.id, 2);
      await loader.add(game);

      const preview = await loader.getGameAtOrBefore(game.id, 2);
      const restored = await loader.restoreGameAt(game.id, 2);

      expect(preview.generation).eq(2);
      expect(restored.generation).eq(2);
      expect(await db.getSaveIds(game.id)).has.members([0, 1]);
    });

    it('deleteGame removes the saves, participants and results', async () => {
      const db = dbFactory();
      const player = TestPlayer.BLACK.newPlayer();
      const game = Game.newInstance('g123456789013', [player], player, 'spectatorid');
      await db.lastSaveGamePromise;
      await db.saveGame(game);
      db.saveGameResults(game.id, 1, 1, game.gameOptions, []);

      await db.deleteGame(game.id);

      expect(await db.getSaveIds(game.id)).is.empty;
      expect((await db.getParticipants()).find((entry) => entry.gameId === game.id)).is.undefined;
      expect(await db.getGameIds()).not.include(game.id);
    });

    it('deleteOrphanParticipants removes only participants without a game', async () => {
      const db = dbFactory();
      const player = TestPlayer.BLACK.newPlayer();
      const game = Game.newInstance('g123456789015', [player], player, 'spectatorid');
      await db.lastSaveGamePromise;
      await db.saveGame(game);
      db.database.prepare('INSERT INTO participants (game_id, participant) VALUES (?, ?)').run('g999999999999', 'p999999999999');
      db.database.prepare('INSERT INTO participants (game_id, participant) VALUES (?, ?)').run('g999999999999', 's999999999999');

      expect(await db.deleteOrphanParticipants()).eq(2);

      const participants = await db.getParticipants();
      expect(participants.find((entry) => entry.gameId === 'g999999999999')).is.undefined;
      expect(participants.find((entry) => entry.gameId === game.id)).not.is.undefined;
    });

    it('purgeUnfinishedGames removes stale games with padded running status', async () => {
      const db = dbFactory();
      const player = TestPlayer.BLACK.newPlayer();
      const game = Game.newInstance('game-padded-running-status', [player], player, 'spectatorid');

      await db.lastSaveGamePromise;
      await db.saveGame(game);

      const latestSaveId = Math.max(...await db.getSaveIds(game.id));
      const nowSeconds = Math.floor(Date.now() / 1000);
      const staleSeconds = nowSeconds - (2 * 86400);
      for (const saveId of await db.getSaveIds(game.id)) {
        await db.setSaveCreatedTime(game.id, saveId, staleSeconds);
      }
      db.database.prepare('UPDATE games SET status = ? WHERE game_id = ? AND save_id = ?').run(' running ', game.id, latestSaveId);

      await db.purgeUnfinishedGames('1');

      expect(await db.getSaveIds(game.id)).is.empty;
      expect((await db.getParticipants()).find((entry) => entry.gameId === game.id)).is.undefined;
    });
  },
});
