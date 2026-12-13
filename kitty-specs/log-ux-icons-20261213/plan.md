# Implementation Plan: Log Icons and One-Line Conversion Costs

**Spec**: `kitty-specs/log-ux-icons-20261213/spec.md`

## Design

- Keep the existing log message contract (English template + `LogMessageData`); add icon shortcodes that the markdown renderer already understands, so server messages stay testable and translatable.
- `LogHelper.logTilePlacement` maps greenery, city and ocean to `:i:<tile>:`; other tiles keep their card name.
- `markdown.ts` gives `:i:` icons `role=`img`` and a translated `aria-label`/`title`, so icon-only lines keep a text alternative.
- `ConvertPlants` logs `spent N[plants] to place [greenery] at G2` and suppresses the generic placement line through a new optional `logPlacement` flag on `addTile`/`addGreenery`/`simpleAddTile`, then records `-N` plants as the message effect.
- `ConvertHeat` logs `spent N[heat] to raise [temperature] 1 step` inside the `spendHeat` callback, measuring the heat actually removed so Stormcraft/Sistemas Seebeck paths never claim heat that was not spent, and records `-N` heat as the effect.
- `LogMessageComponent` renders card tags unconditionally and drops the clock glyph.
- `ActionLogRow` prints the signed amount for global effects too.

## Work Packages

### WP01 - Tile icons in log lines
- `src/server/LogHelper.ts`, `src/client/markdown/markdown.ts`, `src/styles/markdown.less`.
- Accessible names for `:i:` icons; greenery/city backgrounds from `assets/tiles`.

### WP02 - Convert Plants one-line cost
- `src/server/cards/base/standardActions/ConvertPlants.ts`, `src/server/Game.ts`, `src/server/IGame.ts`, locales.
- Suppress the duplicate placement line for this action only.

### WP03 - Convert Heat one-line cost
- `src/server/cards/base/standardActions/ConvertHeat.ts`, locales.

### WP04 - Card tags everywhere and no clock
- `src/client/components/logpanel/LogMessageComponent.vue`.

### WP05 - Effect amounts in the replay action row
- `src/client/components/logpanel/ActionLogRow.vue`.

### WP06 - Verification
- Focused server and client specs, type check, lint, and the full client suite; branch pushed with a draft PR.

## Verification Commands

```bash
npx vitest run tests/client/components/logpanel
npx mocha --import=tsx --require tests/testing/setup.ts tests/cards/base/standardActions/ConvertPlants.spec.ts tests/cards/base/standardActions/ConvertHeat.spec.ts
npx mocha --import=tsx --require tests/testing/setup.ts tests/Game.spec.ts
npm run lint:server && npm run lint:i18n && npm run lint:client && npm run lint:css
npx vitest run
```

The concrete commands actually run are recorded in `tasks.md`.