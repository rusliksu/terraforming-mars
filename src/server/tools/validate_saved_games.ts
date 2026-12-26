require('dotenv').config();

import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import BetterSqlite3 = require('better-sqlite3');
import type {SerializedGameRow} from '../database/SaveCorpusValidator';

// Bind the exact input to its database key, even when an undo reuses a save number.
function saveFingerprint(row: SerializedGameRow): string {
  return createHash('sha256').update(JSON.stringify(row.gameId)).update(row.serialized).digest('hex');
}

function readLatestSaves(filename: string): Array<SerializedGameRow> {
  const database = new BetterSqlite3(filename, {readonly: true, fileMustExist: true});
  try {
    database.pragma('query_only = ON');
    return database.prepare(`
      SELECT latest.game_id AS gameId, latest.game AS serialized
      FROM games AS latest
      INNER JOIN (
        SELECT game_id, MAX(save_id) AS max_save_id
        FROM games
        GROUP BY game_id
      ) AS latest_save
        ON latest.game_id = latest_save.game_id
       AND latest.save_id = latest_save.max_save_id
      ORDER BY latest.game_id
    `).all() as Array<SerializedGameRow>;
  } finally {
    database.close();
  }
}

export function validateSavedGames(argv: ReadonlyArray<string>) {
  const [filename, mode, fingerprints] = argv;
  if (!filename?.trim() || (argv.length !== 1 &&
    (argv.length !== 3 || !fingerprints || (mode !== '--record' && mode !== '--compare')))) {
    throw new Error('Usage: validate_saved_games.js <sqlite-path> [--record|--compare <fingerprints>]');
  }
  const rows = readLatestSaves(path.resolve(filename));
  const known = mode === '--compare' ? new Set(fs.readFileSync(fingerprints, 'utf8').split('\n')) : undefined;
  const pending = known ? rows.filter((row) => !known.has(saveFingerprint(row))) : rows;
  // The card manifests and game engine are expensive to load during the outage.
  if (pending.length > 0) {
    if (require.main === module) {
      const {globalInitialize} = require('../globalInitialize') as typeof import('../globalInitialize');
      globalInitialize();
    }
    const {validateSerializedGameRows} = require('../database/SaveCorpusValidator') as typeof import('../database/SaveCorpusValidator');
    validateSerializedGameRows(pending);
  }
  if (mode === '--record') {
    // Publish only after every row passed. The file contains no game IDs or save data.
    fs.writeFileSync(fingerprints, rows.map(saveFingerprint).join('\n'), {flag: 'wx', mode: 0o600});
  }
  return {validated: pending.length, reused: rows.length - pending.length};
}

if (require.main === module) {
  try {
    const started = Date.now();
    const summary = validateSavedGames(process.argv.slice(2));
    console.log(JSON.stringify({...summary, elapsedMs: Date.now() - started}));
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Save corpus validation failed.');
    process.exitCode = 1;
  }
}
