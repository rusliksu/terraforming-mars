import {expect} from 'chai';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import {SQLite} from '@/server/database/SQLite';

const BUSY_TIMEOUT_MS = 10_000;

class TestSQLite extends SQLite {
  get handle() {
    return this.db;
  }

  close(): void {
    this.db.close();
  }
}

describe('SQLite connection settings', () => {
  let workspace: string;
  let filename: string;

  beforeEach(() => {
    workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'tm-sqlite-settings-'));
    filename = path.join(workspace, 'legacy.db');
  });

  afterEach(() => {
    fs.rmSync(workspace, {recursive: true, force: true});
  });

  it('migrates a legacy DELETE-mode database to WAL and applies busy_timeout explicitly', async () => {
    const gameId = 'g-legacy-wal';
    const state = {id: gameId, lastSaveId: 0, phase: 'action'};
    const legacy = new Database(filename);
    legacy.pragma('journal_mode = DELETE');
    legacy.exec(`CREATE TABLE games (
      game_id varchar, players integer, save_id integer, game text,
      status text default 'running',
      created_time timestamp default (strftime('%s', 'now')),
      PRIMARY KEY (game_id, save_id))`);
    legacy.prepare('INSERT INTO games (game_id, players, save_id, game) VALUES (?, ?, ?, ?)')
      .run(gameId, 2, 0, JSON.stringify(state));
    legacy.close();
    expect(fs.existsSync(`${filename}-wal`)).eq(false);

    const database = new TestSQLite(filename);
    try {
      await database.initialize();
      expect(database.handle.pragma('journal_mode', {simple: true})).eq('wal');
      expect(database.handle.pragma('synchronous', {simple: true})).eq(2);
      expect(database.handle.pragma('busy_timeout', {simple: true})).eq(BUSY_TIMEOUT_MS);
      expect(await database.getGame(gameId)).deep.eq(state);
    } finally {
      database.close();
    }

    const reopened = new Database(filename);
    try {
      expect(reopened.pragma('journal_mode', {simple: true})).eq('wal');
    } finally {
      reopened.close();
    }
  });

  it('keeps in-memory databases in memory while applying busy_timeout', async () => {
    const database = new TestSQLite(':memory:');
    try {
      await database.initialize();
      expect(database.handle.pragma('journal_mode', {simple: true})).eq('memory');
      expect(database.handle.pragma('busy_timeout', {simple: true})).eq(BUSY_TIMEOUT_MS);
    } finally {
      database.close();
    }
  });
});
