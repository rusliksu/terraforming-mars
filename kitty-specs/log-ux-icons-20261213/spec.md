# Mission Specification: Log Icons and One-Line Conversion Costs

**Branch**: `codex/log-ux-icons`
**Created**: 2026-12-13
**Base**: `origin/main` @ b022954c3
**Status**: Implemented and verified; PR open for review
**Input**: Ruslan asked for a more readable action log: show a greenery tile as an icon, write the plant cost into the placement line instead of hiding it behind a hover/expansion, do the same for heat and cards with a similar effect, print card tags next to every card name, drop the clock glyph, and look for other small readability wins. He asked for internet best practices and a Spec Kitty delivery.

## Observed problem

- `LogHelper.logTilePlacement` renders the ocean tile as `:i:ocean:` but greenery and city stay as words, so the log mixes icon lines and word lines.
- `ConvertPlants` deducts the plant cost with a bare field write (`player.plants -= cost`) and `ConvertHeat` deducts through `spendHeat`, which logs nothing. The cost is invisible in the flat log and in the replay action row; the row only offers effect icons whose meaning sits in a `title` tooltip.
- `ConvertPlants` therefore produces `used [Convert Plants] standard action`, `placed a greenery tile at G2`, `raised the oxygen level 1 step` with no hint of the 8 plants paid.
- Card tags render only when a call site opts in with `{tags: true}` (8 call sites), so the same card appears with tags on one line and without them on the next.
- `LogMessageComponent.icon` prints `&#x1f551;` (clock face) for every player-less default line. It carries no information beyond the line itself.
- `ActionLogRow` hides the amount of a global effect for 1-3 steps (it repeats the icon instead), so `+1 oxygen` vs `+1 temperature` needs the tooltip.

## Acceptance Scenarios

1. Converting plants logs one line that names the plants paid, the greenery tile as an icon and the destination space: `Blue spent 8[plants] to place [greenery] at G2`.
2. Converting heat logs one line that names the heat paid and the temperature step, matching the existing Kelvinists Turmoil policy line.
3. The plant cost appears as a `-8` resource effect on the replay action row, next to the `+1 oxygen` global effect.
4. Placing a greenery, city or ocean tile anywhere in the log uses the tile icon instead of the word.
5. Every card name in the log carries its tags, with or without a call-site opt-in.
6. Player-less default log lines no longer start with the clock glyph; private lines keep their speech-balloon marker.
7. A global effect in the replay action row always shows its signed step count; the hover label stays.
8. Saved replays recorded before this change keep rendering (legacy message forms are still recognised where the client matches message text).

## Requirements

| ID | Requirement |
|----|-------------|
| FR-001 | Tile placement lines SHALL render greenery, city and ocean tiles as icons with an accessible name. |
| FR-002 | Convert Plants SHALL log the plants paid and the chosen space in the same line as the placement, replacing the duplicate generic placement line. |
| FR-003 | Convert Heat SHALL log the heat paid and the temperature step in one line. |
| FR-004 | Both conversions SHALL record the paid resource as a negative resource effect so the replay action row shows it without hover. |
| FR-005 | Card names in the log SHALL always render their tags. |
| FR-006 | The clock glyph SHALL be removed from player-less default lines. |
| FR-007 | Replay global effects SHALL always show their signed amount. |
| NFR-001 | Focused server and client tests SHALL cover each requirement. |
| NFR-002 | Type check, lint, and the client/server test suites SHALL pass. |
| C-001 | Gameplay, balances, option availability and cost rules SHALL NOT change. |
| C-002 | No live game, database, or deployment mutation is part of this mission. |
| C-003 | New user-visible English keys SHALL keep existing translations intact; removed keys SHALL move to `deprecated.json` for saved games. |

## Research input

- USWDS tooltip guidance: do not hide information necessary for completing a task behind a tooltip, and do not use a tooltip when the content fits outside it (https://designsystem.digital.gov/components/tooltip/).
- WCAG 2.2 SC 1.1.1: every non-text element needs a text alternative (https://www.w3.org/WAI/WCAG22/Understanding/non-text-content.html).
- NN/g: icons need text labels; icon-only controls are harder to recognise (https://www.nngroup.com/articles/icon-usability/).
- Consequence applied here: cost and result stay visible as text plus icon, accessible names are attached to icon spans, and tooltips only repeat what is already readable.

## Success Criteria

- Focused `ConvertPlants`, `ConvertHeat`, `LogMessageComponent`, `ActionLogRow` specs pass with exact message assertions.
- `npm run lint:server`, `npm run lint:client`, `npx vitest run` for the two specs and the focused mocha specs pass.
- Diff limited to the log pipeline, the two standard actions, styles, locales and their tests.
