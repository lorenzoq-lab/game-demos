# game-demos

One service that holds browser game prototypes, each at its own path, written against one framework. It is the staging
area for virtual-casino-world (`D:/Projects/virtual-casino-world`, VCW): games are built here in VCW's plugin shape and
moved there later. How it is built and why is in `docs/ARCHITECTURE.md`; what is left to do is in `docs/TODO.md`. This
file holds the standing rules: each says why in a few words.

---

## Tech-Core

If `../tech-core/` is present as a sibling directory, read these files before proceeding:

1. `../tech-core/guardrails.md`: what agents can and cannot execute
2. The agent persona for the task: `../tech-core/.claude/agents/<role>.md`
3. The relevant knowledge guide: `../tech-core/knowledge/<domain>-guide.md`

| Work on                                      | Persona             | Guide               |
| -------------------------------------------- | ------------------- | ------------------- |
| `services/game` (Fastify game service)       | `backend-engineer`  | `backend-guide.md`  |
| `apps/web`, game panels in `games/*`         | `frontend-engineer` | `frontend-guide.md` |
| `Dockerfile`                                 | `release-engineer`  | `release-guide.md`  |
| `tools/`, the asset tooling, the npm scripts | `platform-engineer` | `platform-guide.md` |

These supersede the conventions summary below where they overlap, except for the deviations this repository has
decided (listed in `docs/ARCHITECTURE.md`, section 12), which hold here. If `../tech-core/` is absent, proceed using
this file alone. On a Windows checkout without symlinks, tech-core's own `CLAUDE.md` is a one-line stub: read
`../tech-core/AGENTS.md` instead.

---

## Product context

- **Game service** (`services/game`): Node, Fastify, with Next.js mounted in the same process (tech-core's
  single-process shape). Sessions, chips (an in-memory ledger), fixed tables per game, and the game registry.
- **Web app** (`apps/web`): Next.js App Router, React. The hub at `/`; `/<slug>` joins a free table and
  `/<slug>/t/<tableId>` shows the game's panel in the panel host, in the table's skin.
- **Games** (`games/<slug>`): each brings its own engine, a `GameDef` on the contract in `packages/sdk`, a panel, its
  metadata, its fixed tables, its wording and its skins. `catalog/` is the one list of games.
- **SDK** (`packages/sdk`): a copy of VCW's `@casino/sdk`. `src/` is VCW's and is never edited here; our additions go
  in `additions/`, the `@casino/sdk-additions` package (see `packages/sdk/SOURCE.md`).
- **Assets**: sources are versioned with DVC in the team's Google Drive folder (named in `tools/assets.drive.json`) through rclone, never in git; delivery files are
  loose files under `<media URL>/<slug>/<version>/`.

## Local layout

```
services/    game: the Fastify service, which mounts Next
apps/        web: the Next.js app (hub, panel host, site skin, i18n)
packages/    sdk: the plugin contract (VCW's copy, plus additions); shared: the framework's rules
catalog/     the one list of games
games/       one folder per game, named by its slug
tools/       checks, launchers and the asset tooling, run as TypeScript by Node 24
docs/        ARCHITECTURE.md, TODO.md
```

## Environments

- **Local**: the service on <http://localhost:3300> (`npm run dev`, `.claude/launch.json`). Ports 3000, 3100, 3101 and 3200 belong to the demo
  and VCW: never use or stop them here.
- **dev / prod**: none yet. Infrastructure and deployment are deferred (`docs/TODO.md`, phase 7).

## Running locally

```
npm install          once
npm run dev          the service, the hub and the games on http://localhost:3300 (Next in dev mode)
npm run build        the web app's production build; npm start then serves it
npm run check        format, lint, type checks, tests, seams:check, validate:env and sdk:diff
npm test             Vitest, then Jest for services/game
npm run seams:check  no game named in framework code, no colours outside tokens, every game's route files
npm run validate:env the settings in .env (see .env.example), against the catalog
npm run sdk:diff     compares packages/sdk with VCW's committed copy
npm run assets:build builds each game's asset keys into dist/media and moves its pin (commit assets.lock.json)
npm run assets:report each game's pin, whether it is built here, and its sizes
npm run doctor       checks the artist tools and the drive connection (changes nothing)
npm run assets:pull -- <slug>    also assets:status, assets:add, assets:push: a game's sources, through DVC
```

A person, not an agent, runs `tools/bootstrap.ps1`, `npm run setup` and `npm run assets:upload -- <slug>` (see the
guardrails below).

---

## Conventions summary

### Games

- Play chips only, guests only, as in VCW. (VCW's rules, and games move there.)
- The server decides everything: clients send intents and render the state they are given. (VCW's plugin model.)
- Table state is polled over HTTP; no per-game WebSockets. (VCW's model; `/<slug>/ws` stays reserved.)
- Reserved paths: `api`, `world`, `media` and anything starting with `_` are never game slugs. (Shared routes.)

### Code

- Follow tech-core's backend guide in `services/game` and its frontend guide in `apps/web` and the panels, with this
  repository's decided deviations (`docs/ARCHITECTURE.md`, section 12). Add a library from a guide's list only when the
  code first needs it. (Owner's decision.)
- Versions are pinned exactly (`.npmrc` has `save-exact`). (tech-core.)
- Tests: Jest in `services/`, Vitest everywhere else, as in VCW. (VCW's copied SDK and game tests import Vitest.)
- Framework versus content: nothing in `services/`, `packages/`, `tools/` or `apps/` may name a game, except
  `catalog/` and each game's route folder `apps/web/src/app/<slug>/`. (Games are plugins; `seams:check` enforces it.)
- Styles use tokens only: Tailwind's theme holds only the `--skin-*` tokens, and colours are written only in the site
  skin (`packages/shared/src/site.ts`) and the games' skins. (Skins restyle every panel; `seams:check` enforces it.)
- Every user-facing string goes through `t()`: the site's in `apps/web/src/i18n/en_US.ts`, a game's in its own
  `i18n/en_US.ts` with keys starting `<slug>.`. (tech-core; skins override a game's wording by key.)
- `packages/sdk/src` is VCW's: never edit it. `npm run sdk:diff` must report no differences. (It is a copy to be kept
  in step.)

### Assets

- Source assets never go in git. Artists commit their own sources through DVC; the dev setup is automated. (Git LFS
  storage is limited.) The one exception is hello's few hundred bytes of hand-made SVG in `games/hello/assets/src`, so
  the pipeline runs without the drive. (Owner's decision, 2026-12-07.)
- A panel gets its files through `PanelProps.assets`, art and sounds by the skin's slot names, never by a skin's file;
  every key it asks for is in its game's `assets/keys.ts`. (A missing key is a bug, counted in `window.__mediaMisses`.)
- Download checksums in `tools/tools.lock.json` come only from the publishers' own checksum files; a platform without
  one is left out, never guessed. (Setup refuses what it can't check.)
- Never hand-write `.dvc` pointer files or `.dvc/` config: DVC makes them. (They hold hashes of the data.)
- Uploads write only under the game's prefix and never change bucket policy or CORS. (The bucket is shared.)

### Documents and scripts

- Everything written about the project goes in `docs/`: `ARCHITECTURE.md` (how it is built and why, kept true) and
  `TODO.md` (what is left; finished items removed). Standing rules go in this file; `CLAUDE.md` only imports it.
  (Owner's rule, as in VCW.)
- A fixed command is an npm script run from the root: one program (`node tools/<name>.ts`), no shell operators, pass or
  fail in its exit code. (Scripts run the same for anyone and in CI.)
- Pull requests use the shared sections in `../tech-core/processes/pull-requests.md`.

---

## Product-specific guardrails

These add to tech-core's guardrails.

### Git

- Work on `main` for now; feature branches can come later. (Owner's decision, 2026-12-07.)
- Never commit unless asked, and never push. (tech-core's guardrails.)

### Publishing, spending and secrets

- Agents never run `tools/bootstrap.ps1`, `npm run setup` or `npm run assets:upload`: a person does. (They install
  tools, sign in to Google, or publish.)
- Never open or print secrets (`.env`, `.env.local`, `tools/assets.drive.json`, `.tools/rclone.conf`); report only
  whether they are set.
  (`.claude/settings.json` denies reading env files.)
- `tools/assets.drive.json` (the team's drive folder and OAuth client) is shared only among the project's developers
  and never committed; `tools/assets.drive.example.json` is its template. (Owner's decision, 2026-12-07.)
- No infrastructure as code for now. (Owner's decision.)

### Servers

- This repository's server is port 3300. Leave the other projects' servers alone. (They run side by side.)
