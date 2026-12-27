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

function readPendingSaves(filename: string, known?: ReadonlySet<string>) {
  const database = new BetterSqlite3(filename, {readonly: true, fileMustExist: true});
  try {
    database.pragma('query_only = ON');
    const rows = database.prepare(`
      SELECT latest.game_id AS gameId, latest.game AS serialized
      FROM games AS latest
      INNER JOIN (
        SELECT game_id, MAX(save_id) AS max_save_id
        FROM games
        GROUP BY game_id
      ) AS latest_save
        ON latest.game_id = latest_save.game_id
       AND latest.save_id = latest_save.max_save_id
    `).iterate() as Iterable<SerializedGameRow>;
    // Fingerprints include the game ID. No ordering is needed, and SQLite can
    // stream the latest rows without sorting the entire corpus of JSON blobs.
    const pending: Array<SerializedGameRow> = [];
    let reused = 0;
    for (const row of rows) {
      if (known?.has(saveFingerprint(row))) {
        reused++;
      } else {
        pending.push(row);
      }
    }
    return {pending, reused};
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
  const known = mode === '--compare' ? new Set(fs.readFileSync(fingerprints, 'utf8').split('\n')) : undefined;
  const {pending, reused} = readPendingSaves(path.resolve(filename), known);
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
    fs.writeFileSync(fingerprints, pending.map(saveFingerprint).join('\n'), {flag: 'wx', mode: 0o600});
  }
  return {validated: pending.length, reused};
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
