import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import BetterSqlite3 = require('better-sqlite3');
import {validateSavedGames} from '@/server/tools/validate_saved_games';
import {expect} from 'chai';
import {validateSerializedGameRows} from '@/server/database/SaveCorpusValidator';
import {testGame} from '@tests/TestGame';

describe('SaveCorpusValidator', () => {
  it('keeps every latest save stable across load, save, and reload', () => {
    const [game] = testGame(2);
    const summary = validateSerializedGameRows([
      {gameId: game.id, serialized: JSON.stringify(game.serialize())},
    ]);

    expect(summary).deep.eq({validated: 1});
  });

  it('fails with only the game id when a save cannot be validated', () => {
    expect(() => validateSerializedGameRows([
      {gameId: 'g-private', serialized: '{"cardsInHand":["SECRET_CARD"]}'},
    ])).to.throw('Could not validate latest save for g-private.');
  });
});

describe('promotion save checks', () => {
  let directory: string;
  let database: BetterSqlite3.Database;
  let filename: string;
  let fingerprints: string;

  beforeEach(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), 'tm-save-check-'));
    filename = path.join(directory, 'fixture.db');
    fingerprints = path.join(directory, 'validated');
    database = new BetterSqlite3(filename);
    database.exec('CREATE TABLE games (game_id TEXT, save_id INTEGER, game TEXT)');
  });

  afterEach(() => {
    database.close();
    fs.rmSync(directory, {recursive: true, force: true});
  });

  it('only reuses exact matches from the same run and rechecks edits with unchanged save numbers', () => {
    const [game] = testGame(2);
    const insert = database.prepare('INSERT INTO games VALUES (?, ?, ?)');
    const serialized = JSON.stringify(game.serialize());
    insert.run(game.id, 0, 'old');
    insert.run(game.id, 1, serialized);
    expect(validateSavedGames([filename, '--record', fingerprints])).deep.eq({validated: 1, reused: 0});
    expect(fs.readFileSync(fingerprints, 'utf8')).to.match(/^[a-f0-9]{64}$/);
    const compare = () => validateSavedGames([filename, '--compare', fingerprints]);
    expect(compare()).deep.eq({validated: 0, reused: 1});
    expect(validateSavedGames([filename])).deep.eq({validated: 1, reused: 0});
    insert.run('g-other', 0, serialized);
    expect(compare).to.throw('Could not validate latest save for g-other.');
    database.prepare('DELETE FROM games WHERE game_id = ?').run('g-other');
    database.prepare('UPDATE games SET game = ? WHERE save_id = 1').run('broken');
    expect(compare).to.throw('Could not validate latest save for ' + game.id);
  });

  it('checks a changed row even when other rows are reused', () => {
    const [game] = testGame(2);
    const insert = database.prepare('INSERT INTO games VALUES (?, ?, ?)');
    const save = game.serialize();
    for (const id of ['g-b', 'g-a', 'g-c']) {
      insert.run(id, 1, JSON.stringify({...save, id}));
    }
    expect(validateSavedGames([filename, '--record', fingerprints])).deep.eq({validated: 3, reused: 0});
    insert.run('g-b', 2, JSON.stringify({...save, id: 'g-b', generation: 2}));
    expect(validateSavedGames([filename, '--compare', fingerprints])).deep.eq({validated: 1, reused: 2});
  });

  it('never publishes a failed check and fails closed without the first pass', () => {
    database.prepare('INSERT INTO games VALUES (?, ?, ?)').run('g-broken', 0, 'broken');
    expect(() => validateSavedGames([filename, '--record', fingerprints])).to.throw('g-broken');
    expect(fs.existsSync(fingerprints)).eq(false);
    expect(() => validateSavedGames([filename, '--compare', fingerprints])).to.throw('ENOENT');
  });
});
