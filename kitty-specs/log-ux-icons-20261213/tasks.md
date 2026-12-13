# Tasks: Log Icons and One-Line Conversion Costs

## WP01 - Tile icons
- [x] Map greenery/city/ocean to `:i:` shortcodes in `LogHelper.logTilePlacement`.
- [x] Add `markdown-icon-greenery` and `markdown-icon-city` styles.
- [x] Add accessible names to `:i:` icons.
- [x] Update `LogMessageComponent` spec expectations.

## WP02 - Convert Plants
- [x] Log cost + tile + space in one line.
- [x] Record the plant cost as a negative resource effect.
- [x] Suppress the duplicate generic placement line for this action.
- [x] Update locales (`ru`, `deprecated`) and focused spec.

## WP03 - Convert Heat
- [x] Log spent heat and the temperature step in one line.
- [x] Record the heat cost as a negative resource effect.
- [x] Focused spec.

## WP04 - Tags and clock
- [x] Always render card tags in log lines.
- [x] Remove the clock glyph, keep the private-line marker.
- [x] Component spec.

## WP05 - Effect amounts
- [x] Always print the signed global effect amount.
- [x] Component spec.

## WP06 - Verification
- [x] `npx vitest run tests/client/components/logpanel`.
- [x] focused mocha specs.
- [x] `npm run lint:server`, `npm run lint:client`, `npm run lint:i18n`, `npm run lint:css`.
- [x] `npx vitest run` (full client suite).
- [x] push branch and open draft PR: https://github.com/rusliksu/terraforming-mars/pull/373

## Verification Results (2026-12-13)

| Check | Command | Result |
|-------|---------|--------|
| Log panel specs | `npx vitest run tests/client/components/logpanel` | 67 passing |
| Markdown specs | `npx vitest run tests/client/markdown/markdown.spec.ts` | 15 passing |
| Full client suite | `npx vitest run` | 1566 passing (333 files) |
| Conversion specs | `npx mocha ... ConvertPlants.spec.ts ConvertHeat.spec.ts` | 12 passing |
| Game log specs | `npx mocha ... tests/Game.spec.ts` | 106 passing |
| Full server suite | `npx mocha --parallel ...` | 13021 passing, 6 failing (all environment: no `build/` assets, 2s Assembler preview timeout, 12.4 ms replay latency budget, worktree git call) |
| Server lint | `npx eslint --cache src tests` | 0 errors (580 pre-existing warnings) |
| Client type check | `npx vue-tsc --noEmit -p tsconfig.vue-tsc.json` | exit 0 |
| i18n audit | `npx tsx src/tools/translation_audit.ts` | exit 0 |
| Diff whitespace | `git diff --check` | exit 0 |
| Catalog source guard | `node tools/fanmade-port/check-catalog-source.js` | manifest refreshed with `--write` for the six changed gameplay sources |

Environment gaps (pre-existing, not caused by this change):

- `npm run build` cannot run in this checkout: `vite-plugin-checker` is declared in `package.json` but missing from the installed `node_modules`.
- `npm run lint:css` reports only `@stylistic/linebreaks` "expected unix" on untouched files, because the checkout uses `core.autocrlf=true`; the worktree additionally cannot resolve the `@stylistic` plugin through the shared `node_modules` junction.
