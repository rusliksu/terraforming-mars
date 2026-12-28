# Terraforming Mars — Custom Server

<div align="center">
  <img src="https://raw.githubusercontent.com/bafolts/terraforming-mars/main/assets/expansion_icons/expansion_icon_corporateEra.png">
  <img src="https://raw.githubusercontent.com/bafolts/terraforming-mars/main/assets/expansion_icons/expansion_icon_venus.png">
  <img src="https://raw.githubusercontent.com/bafolts/terraforming-mars/main/assets/expansion_icons/expansion_icon_colonies.png">
  <img src="https://raw.githubusercontent.com/bafolts/terraforming-mars/main/assets/expansion_icons/expansion_icon_turmoil.png">
  <img src="https://raw.githubusercontent.com/bafolts/terraforming-mars/main/assets/expansion_icons/expansion_icon_prelude.png">
  <img src="https://raw.githubusercontent.com/bafolts/terraforming-mars/main/assets/expansion_icons/expansion_icon_pathfinders.png">
</div>

Fork of [terraforming-mars/terraforming-mars](https://github.com/terraforming-mars/terraforming-mars) with custom features for competitive 3P play.

**Not affiliated with FryxGames, Asmodee Digital or Steam.**

## Play

**[tm.knightbyte.win](https://tm.knightbyte.win/)** — live server, all expansions enabled.

## Interface guide

[Wrybit interface guide](docs/wrybit-ui-guide.md) — один экран без прокрутки, клавиатура, мобильный режим и скриншоты без адвайзера. В игре: **Player help → Interface & Controls** или клавиша **?**.

## What's different from upstream

- **SmartBot** — improved AI opponent with VP/MC optimization, better card evaluation, adaptive strategy
- **Elo rating system** — player ratings tracked across games, visible in Game History
- **Browser extension** — card tier ratings, synergy hints, draft advisor overlay ([tm-tierlist](https://rusliksu.github.io/tm-tierlist/))
- **Card Tier List** — 700+ cards evaluated for 3P/WGT format with economic analysis and community data
- Various UI tweaks and bugfixes

## Card Tier List

**[rusliksu.github.io/tm-tierlist](https://rusliksu.github.io/tm-tierlist/)** — interactive tier lists for corporations, preludes, project cards, and CEOs.

- 702 cards evaluated (S/A/B/C/D/F)
- Format: 3 players / World Government Terraforming / All Expansions
- Based on mathematical analysis + Reddit COTD community opinions + 290+ real game results

## Setup

Requires **Node.js 26.x** — pinned in `.nvmrc`, enforced by `engines` in `package.json`. The npm bundled with Node 26 is enough; `npm ci` installs native modules for the current Node ABI.

```bash
git clone https://github.com/rusliksu/terraforming-mars.git
cd terraforming-mars
npm install
npm run build
npm run start
```

Server starts at `http://localhost:8080`. Uses SQLite by default (zero config). Set `POSTGRES_HOST` for PostgreSQL.

## Server Release Flow

GitHub Actions in this repo are CI-only. Live deploys for `tm.knightbyte.win` use the scripted staging-first flow documented in [scripts/README-staging.md](scripts/README-staging.md).

- One-command rollout from the clean release checkout: `pwsh -File scripts/rollout_tm_server.ps1`
- Deploy to staging: `pwsh -File scripts/deploy_tm_staging.ps1`
- Verify and promote the tested artifact to prod: `pwsh -File scripts/release_tm_prod.ps1`
- Emergency direct prod deploy remains blocked by default in `deploy_tm_server.ps1`

## Verify Production After Deploy

Run these commands from the clean release checkout after a promotion:

```powershell
git status --short
git rev-parse HEAD
Invoke-WebRequest https://tm.knightbyte.win/ | Select-Object StatusCode
Invoke-RestMethod https://tm.knightbyte.win/release.json | Select-Object environment,gitSha,artifactSha256,sourceTreeClean
npx mocha --import=tsx --require tests/testing/setup.ts "tests/Style.spec.ts"
```

Expected values:

- `git status --short` prints nothing.
- local `HEAD` equals `release.json.gitSha`.
- `release.json.environment` is `prod` and `sourceTreeClean` is `true`.
- the home page returns HTTP `200`.
- the Style test suite reports `32 passing`.

The packaged production runtime includes `README.md` and `CHANGELOG.md`, but not `tests/` or `src/`; run the test command from the source checkout whose `HEAD` matches the production `gitSha`.

## Upstream

Based on the [open-source TM project](https://github.com/terraforming-mars/terraforming-mars) by Brian Folts and contributors. Regularly synced with upstream.

## License

GPLv3


Ubuntu Regular v21 (Copyright 2011 Canonical Ltd.) is distributed under the [Ubuntu Font Licence 1.0](assets/ubuntu-font-licence.txt).
The six WOFF2 subsets come from [@fontsource/ubuntu 5.3.1](https://www.npmjs.com/package/@fontsource/ubuntu/v/5.3.1).

Russian Prototype font: https://fonts-online.ru/fonts/prototype-rus-daymarius (copyright 2001, free for personal use)
Polish Prototype font: https://www.gry-planszowe.pl/viewtopic.php?p=1489006#p1489006 (copyright 2001, free for personal use)
Board Game Icons: http://www.kenney.nl/ (Creative Commons Zero, CC0)
