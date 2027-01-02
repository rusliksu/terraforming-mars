# TM Staging Release Flow

Use staging first, then promote the exact tested artifact to prod.

GitHub Actions in `.github/workflows/main.yml` are CI-only. They do not deploy `tm.knightbyte.win`; the scripts in this directory are the release path.

## URLs

- Staging: `https://staging.tm.knightbyte.win/`
- Preview: `https://preview.tm.knightbyte.win/`
- Prod: `https://tm.knightbyte.win/`

## Services on VPS

- Staging app: `tm-server-staging`
- Preview app: `tm-server-preview`
- Prod app: `tm-server`

TM Telegram secrets are not source-managed. Keep `TM_BOT_TOKEN` in
`~/.config/tm-server.env` on the VPS; prod `tm-server` loads it via
`EnvironmentFile`. Staging also loads the shared env file, but its unit must
set `TM_DISABLE_TELEGRAM=1` so test/E2E games never send real turn notices.

Keep the Sentry CI credential separate from that runtime environment. The
runtime file may contain `SENTRY_DSN` and `SENTRY_ENVIRONMENT`, but
`SENTRY_AUTH_TOKEN` must exist exactly once in
`~/.config/tm-sentry-release.env`. Both files must be regular files owned by
the service user with mode `600`. The staging wrapper checks this boundary on
the VPS before it changes the release symlink or restarts the app.

Server error reporting requires a runtime DSN, a clean release manifest and a
full Git SHA. The staging process uses `SENTRY_ENVIRONMENT=staging` with a
`staging` manifest. The production unit sets `SENTRY_ENVIRONMENT=production`
for its Node process after loading the shared file. Only a `prod` manifest
matches this setting. Preview and mismatched releases send no events.

Production events include the error category, application source locations,
release, service and error boundary. They omit the error message, request,
gameplay input, game ID and player ID. The production unit template must be
applied at an approved production rollout. Deploying the application to
staging does not update installed units.

## Safe default source

The staging release source is the sibling clean checkout:

- `C:\Users\Ruslan\tm\terraforming-mars-release-main`

Before a staging deploy, that checkout MUST have an empty `git status --short` and
`git rev-parse HEAD` equal to `git rev-parse origin/main`. Refresh the checkout
and its `origin/main` reference before deploy; the deploy scripts do not fetch or
merge automatically. A feature branch, local-only commit, dirty tree, or primary
working tree is not a staging release source.

Staging uses the Linux artifact `tm-<full SHA>` from the successful `push` to
`main` in `rusliksu/terraforming-mars` (`.github/workflows/main.yml`). Use
PowerShell 7.4+ and an authenticated GitHub CLI with Actions read access.
The rollout refreshes Git only: no local `npm ci`, build or repack. The VPS
still installs runtime dependencies on a cache miss. Preview is unchanged.

The download is pinned to the run and artifact IDs. The ZIP digest, inner
tarball SHA-256, Git SHA, compiled build and required files must match. The
VPS checks the same tarball again before extraction and writes the staging
manifest separately. A redeploy is skipped only for the same clean Git SHA
**and** artifact SHA. Pending/failed CI, missing or expired artifacts (30 days),
or failed validation stop deployment; there is no fallback to another commit
or to a local build. Wait for successful CI or restore the artifact with a
successful main workflow run for that commit.

## Temporary deployment files

The remote shell in `deploy_tm_server.ps1` cleans up its own upload, extraction
directory and temporary dependency install on exit, including a failed
`npm ci` and handled HUP, INT or TERM signals. It checks ownership and file
identity before removal. A busy deploy lock leaves the other job's metadata
intact. The published release, shared dependency cache and database stay
outside this cleanup.

An interrupted upload before the remote shell starts, SIGKILL or a host crash
can still leave files behind. Check the run token and the deploy lock before
investigating leftovers. Exercise the shell locally on Linux with
`python3 scripts/tests/test_tm_deploy_cleanup.py`. The tests use temporary
files and simulated services.

## Service Sync

Sync versioned VPS service units before rollout:

```powershell
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\sync_tm_services.ps1 `
  -VpsHost hostkey-codex
```

This covers:

- TM runtime units from this repo (`tm-server`, `tm-server-staging`, `tm-elo`)
- TM public nginx sites plus the shared `stream.conf` SNI gateway for `tm.knightbyte.win` and `staging.tm.knightbyte.win`
- Preview can be synced too when you explicitly pass `-EnablePreview`
- TM watcher units from sibling `tm-tierlist`

Ordinary application rollout does not synchronize service units. Pass
`-SyncServices` to `rollout_tm_server.ps1` only when the versioned units or
nginx configuration are intentionally part of the release. Watcher restarts
still require `-RestartWatchersDuringServiceSync`.

## Hard Rules

- `prod` is promote-only. Do not deploy directly to `prod`; use staging first and then promote the tested artifact.
- Runtime scripts target `hostkey-codex` by default. Pass the old `vps` alias explicitly only for a verified fallback service that has not migrated.
- Treat releases as a single release train. Collect finished commits into one clean release checkout, deploy that exact checkout to staging once, verify it, then promote the exact staging artifact to prod.
- Do not run parallel TM staging deploys or prod promotes from multiple Codex sessions. The scripts take a VPS-wide `/home/openclaw/tm-runtime/.deploy.lock` and fail fast if another TM deploy/promote is already running.
- If another Codex session has new commits, stop and merge/rebase them into the train before the staging deploy; do not keep replacing staging with partial slices.
- Staging source MUST be a clean git checkout whose exact `HEAD` equals the local `origin/main` SHA. The staging guard rejects missing/mismatched `origin/main` and rejects `-AllowDirtySource` and `-AllowPrimaryWorkingTree`.
- If `git status --short` is not empty, or `HEAD` is not exact `origin/main`, stop and refresh the release checkout; do not bypass the guard.
- The main working tree `C:\Users\Ruslan\tm\terraforming-mars` is for day-to-day development, not the default release source.
- Do not hot-patch `build/*.js` or `assets/*` on the VPS. Emergency fixes must be carried back into source and re-released through staging.
- Do not hot-patch source-managed `elo/*` files on the VPS. Only `elo-data.json`, `data.json`, logs, and similar generated outputs should remain mutable there.
- Trust `release.json`, not folder mtimes or guesses. Staging and prod should always be able to prove they serve the same artifact hash.
- VPS runtime should be immutable-by-default: release code lives under `/home/openclaw/tm-runtime/<env>/releases/*`, services run from `/home/openclaw/tm-runtime/<env>/current`, and mutable data lives under `/home/openclaw/tm-runtime/<env>/shared`.

## Abandoned Realtime Games

The prod promote gate blocks every non-turn-based game unless its exact ID was
confirmed abandoned in the operator ledger. `-RealtimeGameStaleDays` (default
10) only separates old evidence in the audit output; age never authorizes a
promotion.

- Ledger: `C:\Users\Ruslan\tm\.tmp\tm-release\prod-ignored-games.txt`
  (loaded by default by the release and rollout wrappers so a promotion cannot
  silently skip it; override with `-IgnoredRealtimeGameIdFile`; never committed,
  never inferred).
- Format: one `<game-id>` per line, optional trailing `# note`.

```powershell
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\tm_ignored_realtime_games.ps1 -List
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\tm_ignored_realtime_games.ps1 -Add g1c62f3657ee8 -Note "idle since 2026-09-09"
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\tm_ignored_realtime_games.ps1 -Remove g1c62f3657ee8
```

Only a human declares a game abandoned: nothing infers it. `release_tm_prod.ps1`
loads the default ledger and `rollout_tm_server.ps1` forwards the same file, then
merges it with the per-run `-IgnoredRealtimeGameId` ids; the merged count and ids
are echoed before the locked remote gate runs. The gate fails closed for unknown
ids, missing or future save timestamps, fresh realtime games, and stale realtime
games that are not explicitly listed. Point `-IgnoredRealtimeGameIdFile` at a
missing or empty file to run without the operator ledger.

The current idle time of every running game is visible read-only from the
release checkout; the query mirrors the gate's own latest-save lookup:

```bash
sqlite3 -readonly "file:/home/openclaw/tm-runtime/prod/shared/db/game.db?mode=ro" -json \
  "SELECT latest.game_id, CAST(strftime('%s','now') AS INTEGER) - latest.created_time AS idle_seconds \
   FROM games AS latest \
   INNER JOIN (SELECT game_id AS gid, MAX(save_id) AS max_save_id FROM games GROUP BY game_id) AS m \
     ON latest.game_id = m.gid AND latest.save_id = m.max_save_id \
   WHERE trim(latest.status) = 'running' ORDER BY idle_seconds ASC;"
```

## Staging Game Cleanup

Staging accumulates abandoned test games. `scripts/cleanup_tm_games.ps1` lists them and
deletes explicit ids (or a deliberately bounded bulk selection) with a replayed-and-verified
backup, using the same latest-save idle rule as the prod promote gate.

```powershell
# What is running, with seats, phase and idle hours (read-only)
pwsh -File scripts\cleanup_tm_games.ps1 -Environment staging -List

# Dry run for explicit ids: shows row counts, deletes nothing
pwsh -File scripts\cleanup_tm_games.ps1 -Environment staging -GameId ga55c39032531

# Delete explicit ids (backup is verified by replay before anything is deleted)
pwsh -File scripts\cleanup_tm_games.ps1 -Environment staging -GameId ga55c39032531 -Apply

# Bulk: single-seat games idle for 90+ days, at most 400 of them
pwsh -File scripts\cleanup_tm_games.ps1 -Environment staging -MinIdleDays 90 -AllowBulk -MaxGames 400 -Apply
```

Guards:

- `prod` requires `-AllowProd`; bulk selection requires `-AllowBulk` on top of `-Apply`;
- a game whose latest save is newer than `-MinIdleMinutes` (default 60) is treated as active and refused;
- **a game with 2+ seats is refused** (and skipped in bulk) unless `-AllowMultiplayer` says otherwise:
  a two-seat staging game can be somebody's real match;
- **fresh phases (`initial_drafting`, corporation drafting, `prelude`, `ceos`) are refused** unless
  `-AllowFresh`: a game still picking its opening cards is not abandoned;
- games with a `history_archives` row are refused via explicit ids and skipped in bulk;
- bulk selection above `-MaxGames` (default 50) is refused, so the cap is raised on purpose;
- unknown ids fail before anything is written.

Backup and restore:

- before deleting, every affected row is dumped as `INSERT` statements written by one
  `sqlite3` process (the earlier build wrote `.mode insert` as text, which was not replayable);
- the backup is replayed into a scratch database created from the live schema and the per-table
  row counts must match, otherwise the run stops before deleting (`-SkipBackupVerify` opts out);
- restore a game exactly as it was:

```bash
sqlite3 /home/openclaw/tm-runtime/staging/shared/db/game.db < game-cleanup-staging-<stamp>.sql
```

Deletion runs in one transaction over `history_archives`, `game_results`, `completed_game`,
`participants` and `games`, and the script re-reads the database afterwards, failing if any row
is left. The running service keeps already-loaded games in memory, so a deleted game can still
answer until it is evicted or the service restarts; verify removal from the database, not only
from the API.

Run log: `2026-11-11` test game `ga55c39032531` (restored after an accidental delete) plus 96
games idle for 180+ days, then 107 single-seat games idle for 90+ days with the new guards
(30 multiplayer/fresh games skipped, one seat each restored-verified); running games
523 -> 321, `PRAGMA quick_check` = ok.
## Finished Game Compaction

Finished games keep every intermediate save, and those saves dominate the SQLite file.
`scripts/compact_finished_games.ps1` removes saves older than the final one and keeps the
final save, participants, results and the completion record. Dry run by default; every
removed row is backed up and the backup is replayed before deletion.

The verified backup always stays on the VPS in
`/home/openclaw/tm-runtime/<env>/backups/finished-compaction/finished-compaction-<env>-<stamp>.sql`
and survives restarts. Add `-DownloadBackup` to also copy it to `-BackupDir` (defaults to `%TEMP%`).

```powershell
# Dry run for prod: 3 games whose final save is at least 30 days old
pwsh -File scripts\compact_finished_games.ps1 -Environment prod -AllowProd -MinIdleDays 30 -MaxGames 3 -OutputJson

# Apply on staging for one game (needs -AllowBulk)
pwsh -File scripts\compact_finished_games.ps1 -Environment staging -MinIdleDays 30 -MaxGames 1 -AllowBulk -Apply

# Mass batch: the verified backup stays on the VPS by default
pwsh -File scripts\compact_finished_games.ps1 -Environment prod -AllowProd -MinIdleDays 30 -MaxGames 20 -MaxSavesPerRun 6000 -AllowBulk -Apply
```

Guards:

- `prod` requires `-AllowProd`; deletion requires `-Apply -AllowBulk`;
- only games listed in `completed_game` are considered, and games with a `history_archives` row are skipped;
- the final save of every selected game is never deleted;
- `-MaxGames` (default 5) and `-MaxSavesPerRun` (default 2000) cap a single run;
- the verified backup is always kept on the VPS; `-KeepBackupRemote` is a legacy no-op,
  `-DownloadBackup` adds a local copy and `-RemoteBackupDir` overrides the remote directory;
- restore: `sqlite3 game.db < finished-compaction-<env>-<stamp>.sql`.

Limits:

- SQLite reuses freed pages, so the file does not shrink by itself. Reclaim OS space with a
  separate `VACUUM` while the server is stopped; plan it as a maintenance window.
- Deleting rows behind the running service can confuse an already-loaded game until eviction;
  only finished games whose final save is at least `-MinIdleDays` old are selected.

### Point restore from a full snapshot

When a run's per-run SQL backup is gone, a full database snapshot still keeps the removed rows.
`scripts/restore_finished_game_history.ps1` extracts the snapshot, validates every game
(finished, completion record present, only the final save locally, final save id equal to the
snapshot) and copies the missing rows back in one transaction per game.

```powershell
# Dry run: what would come back for two compacted games
pwsh -File scripts\restore_finished_game_history.ps1 -Environment prod -AllowProd -Games g10737534e5cd,g13190060e75d

# Restore them
pwsh -File scripts\restore_finished_game_history.ps1 -Environment prod -AllowProd -Games g10737534e5cd,g13190060e75d -Apply
```

- the snapshot defaults to the newest `*-game.db.gz` in `<env>/backups`; `-Snapshot` overrides it;
- the extracted database lives in `/tmp/tm-restore-history/` and is removed after the run
  unless `-KeepExtracted` is used;
- `-MaxRows` (default 5000) caps one game and `-MinFreeGb` (default 24) guards the temp filesystem;
- `-DatabasePath` with `-AllowCustomDatabase` points the script at a maintenance copy for tests.

2026-11-14 check: 271 compacted games had 101,594 rows (14.83 GB) in the 2026-11-08 snapshot,
every final save id matched, and sampled rows were byte-identical to the attached archives.

## Branch Naming

- `main`: your fork's integration branch on `origin`. Only release commits that are intended to live there.
- `work/<topic>`: normal feature or bugfix branches in the main working tree.
- `sync/upstream/main`: the single long-lived candidate branch in the clean
  release checkout for merging `upstream/main` into your fork. If an older
  `sync/upstream/*` candidate already exists locally or remotely, the sync tool
  reuses that one additively; multiple candidates block the run.
- `hotfix/<topic>`: urgent fix branch cut from the currently released `origin/main`, still released through staging first.

Keep release mechanics simple: release a commit, not a snowflake environment.

## Upstream Sync Order

1. Go to the clean checkout `C:\Users\Ruslan\tm\terraforming-mars-release-main`.
2. Run `scripts\sync_tm_upstream.ps1`. It locks the checkout, fetches explicit
   `origin/main` and `upstream/main`, and is quiet when upstream is already
   contained. On the first run it safely unshallows the dedicated checkout from
   explicit `origin/main`; `-NoFetch` refuses shallow history.
3. Resolve only understood conflicts in the candidate. Gameplay, persistence,
   serialization, and database ambiguity are blocking; never choose an entire
   file with `ours` or `theirs` as a blanket policy.
4. Run the recorded validation gate and review the JSON/Markdown report under
   `C:\Users\Ruslan\tm\.tmp\upstream-sync`.
5. Push/open or update the single custom-repo PR only after the candidate is
   clean and refs are revalidated. Do not mutate an official upstream PR.
6. Review and merge the custom PR manually. `origin/main` is canonical only
   after that merge.
7. Deploy that exact canonical commit to staging and verify `release.json`.
8. Promote only the pinned staging Git/artifact pair after a separate explicit
   production decision. Realtime active games block promotion.

Contribution intent lives in `scripts/upstream-sync/adoptions.json`. An
`adopt_upstream` entry becomes actionable only after its official PR is merged
and that merge is present in the fetched `upstream/main`; overlapping semantics
still require review. Automatic resolution is limited to the ledger's exact
scope, requires exhaustive commit-touch evidence, restores the recorded
upstream tree byte-for-byte, and creates a separate audit commit.

Manual candidate preparation without a remote mutation:

```powershell
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\sync_tm_upstream.ps1
```

After resolving and staging an understood conflict, resume the immutable saved
validation plan with `-Mode Continue`. `-PushCandidate` is a separate opt-in and
pushes only the exact SHA that passed validation, using a normal non-force push.

The weekly DSH task (`TM: недельный sync апстрима`) runs Mondays at 10:00
Moscow time. It prepares and validates a candidate, merges it with a merge
commit once its CI gate is green, then refreshes the release checkout, deploys
and verifies that exact `origin/main` on staging. It never squashes the
candidate and never touches production. Production stays a manual command with
the pinned staging pair:
`release_tm_prod.ps1 -ExpectedGitSha <sha> -ExpectedArtifactSha <sha>`.

## Commands

One-command staging rollout from the clean release checkout:

```powershell
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\rollout_tm_server.ps1
```

This stops after staging by default. Production needs the explicit
`-PromoteProd` switch and remains subject to the pinned-artifact and live-game
gates. Service sync similarly needs `-SyncServices`.

Recommended multi-session flow:

1. Finish each development slice on its own reviewed branch.
2. Merge approved slices into `origin/main`; do not keep a second permanent
   custom integration branch.
3. In one release task, refresh the clean checkout and verify the exact
   `origin/main` commit.
4. Deploy once to staging and run the combined smoke/screenshots.
5. Read the exact staging `gitSha` and `artifactSha256`, then promote with
   `release_tm_prod.ps1`, which requires both literal pins, refuses drift, and
   fails closed when an unconfirmed realtime game exists.

Refresh the clean release checkout before a real rollout (Git-only by default; add `-LocalBuild` only when you intentionally need a local preview/emergency build):

```powershell
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\refresh_tm_release_checkout.ps1
```

Deploy to staging from the safe default source:

```powershell
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\deploy_tm_staging.ps1
```

After deploy, the wrapper runs smoke, validates the clean staging
`release.json` in the post-snapshot, and then creates or reuses the matching
Sentry release/deploy for project `terraforming-mars-staging`. The runtime
event release, Sentry release version, and manifest `gitSha` all use the same
full 40-character SHA. The release API runs only on the VPS; the auth token is
never passed back to the Windows caller.

`release_tm_prod.ps1` runs the isolated Sentry preflight before staging verification
and promote. After a verified prod promote, the release gate, and the post-promote
snapshot, it idempotently records the production deploy (`environment=production`,
deploy name `tm-prod`) for the same Sentry project. With `-SkipProdVerify`, production
Sentry deploy reporting is skipped because the promoted release was not verified.

Preview and emergency direct deploy still package an existing local build; build that `SourceRoot` yourself when using this fallback.

Deploy an isolated preview instance from any clean upstream/fork checkout:

```powershell
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\deploy_tm_preview.ps1 `
  -SourceRoot C:\Users\Ruslan\tm\terraforming-mars-upstream-fix
```

Dry run:

```powershell
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\deploy_tm_staging.ps1 -DryRun
```

Dry-run downloads and validates the GitHub artifact, but does not connect to the VPS or Sentry.

Deploy to staging and skip smoke if you only need the rollout:

```powershell
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\deploy_tm_staging.ps1 -SkipSmoke
```

`-SkipSmoke` keeps the emergency staging rollout path but deliberately skips
the Sentry deploy record because the release was not smoke-verified.

When `-SourceRoot` is supplied for staging, it is accepted only if that source
is clean and its exact `HEAD` equals its local `origin/main`. Feature, local-only,
dirty, and primary sources are rejected; use the preview command above for an
isolated non-main checkout.

Promote the already tested staging artifact to prod, pinned to the intended
release-checkout commit:

```powershell
$intendedGitSha = git -C C:\Users\Ruslan\tm\terraforming-mars-release-main rev-parse HEAD
$intendedArtifactSha = (Invoke-RestMethod https://staging.tm.knightbyte.win/assets/release.json).artifactSha256
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\release_tm_prod.ps1 `
  -ExpectedGitSha $intendedGitSha `
  -ExpectedArtifactSha $intendedArtifactSha
```

The production gate reads every latest running save directly from the live
SQLite database in read-only/query-only mode and repeats the check immediately
before switching public traffic. Realtime games block promotion. If Ruslan has
separately confirmed a listed game is abandoned, record it in the operator ledger
(`tm_ignored_realtime_games.ps1 -Add <game-id>`) or pass its safe id explicitly as
`-IgnoredRealtimeGameId <game-id>`; this exception is never inferred
automatically. Promotion requires the existing
`/home/openclaw/tm-runtime/prod/shared/db/game.db`; it never bootstraps or
migrates a production database.

After the switch, promotion keeps writes blocked until the primary responds,
the served release matches both pins, and ELO responds. A failed readiness
probe retries after 100 ms. Each request has a one-second timeout, with
40 seconds overall for the primary and 20 seconds for ELO. A failed startup
still triggers code rollback.

### Interrupted promotion observer

The promotion payload runs on the VPS in a detached Linux session. Closing
Codex, cancelling the local observer, or losing SSH does **not** cancel that
operation. Its deploy lock, pinned artifact, game gates, and code rollback
checks remain in force. Do not start a new release to find its status.

Before launch, the script prints a run token and a reconnect command. Reconnect
to that exact operation without uploading or re-running any payload:

```powershell
pwsh -File scripts/promote_tm_staging_to_prod.ps1 -HostAlias hostkey-codex `
  -ResumeRunToken <printed-run-token>
```

The observer reports the original exit code and log from
`/home/openclaw/tm-runtime/prod/promotion-jobs/<run-token>`. A missing result or
dead worker is an unknown outcome, never success or permission to retry. A
timeout stops observation only. Job files are private (directory 700, files
600), retained for diagnosis, and are not automatically deleted.

This protects against losing the controlling connection, not a VPS reboot,
OOM kill, or `SIGKILL` of the detached worker. If the observer was interrupted,
finish the normal read-only runtime snapshot and public verification after
checking its result; `-ResumeRunToken` itself does not repeat the outer release
wrapper's post-deploy verification.

Local lifecycle regressions use real Linux process groups and a file-backed
service fixture, never a production DB or service:
`pwsh -File scripts/test_tm_durable_promotion.ps1`. On Windows, the test runs
in the `spec-kitty-baseline` WSL distro (override with `-WslDistribution`);
on Linux it runs directly. Windows fixture inputs are retained under
`D:\tm-db\smartbot-lab\durable-promotion` and Linux processes use a temporary
fixture directory.

### Rollback (verified procedure, 2026-11-18)

Roll back to the previous immutable release, then roll forward again once the problem is understood.
Both directions were executed on staging and prod on 2026-11-18; the numbers below come from those runs.

```powershell
# 0. Pre-flight: no live prod games, no release operation in flight, previous release still present
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\cleanup_tm_games.ps1 -Environment prod -AllowProd -List
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\rollback_tm_runtime.ps1 -Environment prod -DryRun

# 1. Previous release (staging first; prod only on an explicit operator command)
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\rollback_tm_runtime.ps1 -Environment staging
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\rollback_tm_runtime.ps1 -Environment prod

# 2. Roll forward again, or pin any release directory from <env>/releases
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\rollback_tm_runtime.ps1 `
  -Environment prod `
  -TargetRelease 20261118093930-e46e3193527d948fc937449fc3abbb9258214056-20261118083923-18484-4b82bdd5eb3848e49e80d417237f0284
```

What the script does, and how long it takes:

- resolves `<previous>` as the release before `current`, or uses `-TargetRelease`; refuses when the target is already current;
- swaps the `<env>/current` symlink and restarts only that environment's services: `tm-server-staging` on staging, `tm-server` + `tm-elo` on prod;
- systemd stops and starts the unit within the same second (prod 11:02:41 → 11:02:41, staging 10:42:36), so there is no rebuild step and downtime is the app boot only;
- runs `verify_tm_server.ps1` after the swap, so a single command completes in well under a minute on both environments.

Confirm after every switch:

| Check | How | Expected |
|---|---|---|
| Release manifest | `curl https://tm.knightbyte.win/release.json` | `environment=prod`, `gitSha`/`artifactSha256` equal the target release |
| Home page | `curl -I https://tm.knightbyte.win/` | `200` |
| Old bundle is really served | grep `main.<hash>.js` in the home HTML | hash belongs to the target release (2026-11-18: rollback served `main.e14539e4….js`, current serves `main.2fb60968….js`) |
| ELO | `curl https://tm.knightbyte.win/elo/data.json` | `200` |
| Services | `systemctl --user show tm-server tm-elo -p ActiveState -p ExecMainStartTimestamp` | `active` with a fresh start timestamp |
| Games untouched | `cleanup_tm_games.ps1 -Environment prod -AllowProd -List` | same running count as before the switch (0 during the 2026-11-18 run) |
| Current link | `readlink -f /home/openclaw/tm-runtime/prod/current` | target release directory |

Retention: rollback needs two releases per environment, so `prune_tm_runtime.ps1 -KeepNewestReleases 2` keeps exactly `current` + `previous`;
pruning below that removes the rollback target. `-SkipVerify` skips only the post-switch HTTP check — the symlink swap and service restart still happen.

Preview runtime retention cleanup:

```powershell
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\prune_tm_runtime.ps1 -DryRun
```

Apply runtime retention cleanup:

```powershell
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\prune_tm_runtime.ps1
```

Capture mutable TM runtime state to local `D:\tm-vps-archive`:

```powershell
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\backup_tm_runtime_shared.ps1
```

Preview the backup plan or include dependency cache too:

```powershell
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\backup_tm_runtime_shared.ps1 -DryRun
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\backup_tm_runtime_shared.ps1 -IncludeDeps
```

Run backup maintenance end-to-end and prune old local backup sets:

```powershell
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\run_tm_backup_maintenance.ps1
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\run_tm_backup_maintenance.ps1 -DryRun
```

Prune local TM backup roots under `D:\tm-vps-archive`:

```powershell
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\prune_tm_backup_archives.ps1 -DryRun
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\prune_tm_backup_archives.ps1
```

Register or update the daily Windows backup task:

```powershell
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\register_tm_backup_task.ps1
```

Preview or run a shared-state restore from a local backup set:

```powershell
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\restore_tm_runtime_shared.ps1 `
  -Environment staging `
  -BackupRoot D:\tm-vps-archive\20260414_153915 `
  -DryRun
```

Prod restore stays blocked unless you explicitly opt in:

```powershell
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\restore_tm_runtime_shared.ps1 `
  -Environment prod `
  -BackupRoot D:\tm-vps-archive\20260414_153915 `
  -AllowProdRestore
```

Run the full automated release gate:

```powershell
$intendedGitSha = git -C C:\Users\Ruslan\tm\terraforming-mars-release-main rev-parse HEAD
$intendedArtifactSha = (Invoke-RestMethod https://staging.tm.knightbyte.win/assets/release.json).artifactSha256
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\release_tm_prod.ps1 `
  -ExpectedGitSha $intendedGitSha `
  -ExpectedArtifactSha $intendedArtifactSha
```

Run smoke manually:

```powershell
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\smoke_tm_staging.ps1
```

Include the cancel-action state-diff smoke in the staging smoke:

```powershell
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\smoke_tm_staging.ps1 -IncludeCancelAction
```

Run the cancel-action state-diff smoke manually:

```powershell
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\smoke_tm_cancel_action.ps1
```

Run generic verification manually:

```powershell
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\verify_tm_server.ps1 -Environment staging -RequireReleaseManifest -CreateGame
pwsh -File C:\Users\Ruslan\tm\terraforming-mars-release-main\scripts\verify_tm_server.ps1 -Environment prod -RequireReleaseManifest
```

`verify_tm_server.ps1 -CreateGame` is blocked against prod by default. Use
`-AllowProdCreateGame` only when intentionally creating a disposable prod game.

## Notes

- Staging has its own workdir and DB on VPS.
- Prod and staging are split by host on `443` via SNI.
- The `STAGING` badge is host-gated and appears only on `staging.tm.knightbyte.win`.
- `release_tm_prod.ps1` replaces the old manual "check staging, then promote, then open prod" step with scripted gates.
- Release scripts own code, not database contents. They never copy, create,
  replace, restore, or migrate the shared database. An existing database is
  required; initialization and recovery are separate operator actions.
- Promotion validates the existing saves read-only with a bounded timeout.
  After all rows pass, the candidate writes SHA-256 fingerprints of each game
  ID and its serialized save into a private, per-promotion work directory.
  After stopping primary, promotion repeats the live-game gate and reads all
  latest saves again. Only exact matches reuse the first pass. New and changed
  saves must pass both codec round trips before the switch, even when the save
  number is unchanged. Each pass reports validated and reused counts and elapsed
  milliseconds. The standalone rehearsal always performs a full check.
  Promotion then switches the release and starts primary. Failed startup restores only the
  previous code; current player data is preserved. No DB-sized free space is
  required by deployment.
- `rehearse_tm_prod.ps1` is retained as the read-only validation entrypoint.
  `-ValidationTimeoutSeconds` replaces the former copy and maintenance budgets.
  There is no flag to enable database copying in the release path.
- Server startup still performs its normal database writes. Code-only rollback
  cannot undo those writes, so releases must preserve schema/save compatibility.
  A data migration or restore requires a separate reviewed operation. Keep
  independently managed backups; deployment does not manage their retention.
- `release.json` is generated during deploy and is used to prove that staging and prod serve the same artifact hash after promote.
- Rollout syncs `build/`, `assets/`, and the source-managed subset of `elo/` (`index.html`, `elo-api.js`, aliases, and maintenance scripts). It deliberately preserves live Elo data files on the VPS.
- Rollout also carries `package.json` and `package-lock.json`; runtime dependencies are resolved into a managed cache under `/home/openclaw/tm-runtime/<env>/shared/deps/<package-lock-sha256>` instead of linking back to legacy checkout `node_modules`.
- Once both environments are on `tm-runtime/*/current` with managed dependency cache, old `/home/openclaw/terraforming-mars*` checkouts can be archived with `scripts/archive_tm_legacy_checkouts.ps1` as cold backups.
- `rollback_tm_runtime.ps1` switches `current` to a previous or explicit release, restarts only the environment-specific services, and verifies the served `release.json` after the swap. Rollback was exercised in both directions on staging and prod on 2026-11-18 (see Rollback above).
- `prune_tm_runtime.ps1` keeps `current`, `previous`, and the newest release window, then removes unreferenced dependency caches plus older checkout-artifact snapshots.
- `backup_tm_runtime_shared.ps1` captures mutable runtime state (`db`, `elo`, `logs`, plus release metadata) from VPS to `D:\tm-vps-archive` by default; dependency cache stays excluded unless you explicitly pass `-IncludeDeps`.
- `restore_tm_runtime_shared.ps1` restores mutable runtime state from a local backup set, keeps a pre-restore snapshot on VPS under `tm-runtime/<env>/restore-backups`, blocks `prod` by default, and refuses release-mismatched restores unless you explicitly override it.
- `run_tm_backup_maintenance.ps1` is the daily wrapper: capture a new local backup, then prune older local backup roots.
- `prune_tm_backup_archives.ps1` only targets TM runtime backup roots under `D:\tm-vps-archive` that match the timestamped backup layout and leaves unrelated archives alone.
- `register_tm_backup_task.ps1` creates or updates a daily Windows Scheduled Task for the backup wrapper using the current user session.
- Rollout now bootstraps and uses immutable runtime roots:
  - `prod`: `/home/openclaw/tm-runtime/prod`
  - `staging`: `/home/openclaw/tm-runtime/staging`
- `deploy_tm_server.ps1 -Environment prod` is intentionally blocked by default. Use `release_tm_prod.ps1` or `promote_tm_staging_to_prod.ps1`.
- If prod is already dirty and you need to stabilize it without an immediate restart, follow [README-live-cleanup.md](README-live-cleanup.md).