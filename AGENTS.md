# game-demos

One service that holds browser game prototypes, each at its own path, written against one framework. It is the staging
area for virtual-casino-world (VCW, checked out beside this repository as `../virtual-casino-world`): games are built here in VCW's plugin shape and
moved there later. How it is built and why is in `docs/ARCHITECTURE.md`; what is left to do is in `docs/TODO.md`; how
agents develop games is in `docs/DEVELOPMENT.md`. This file holds the standing rules: each says why in a few words.

---

## Before anything: the game scope

These hold for every AI agent, whatever model or tool runs it, and add to tech-core's guardrails: tech-core never
supersedes them. The procedure is in `docs/DEVELOPMENT.md`.

- **Learn the game scope from the user first:** the slugs of the games you may modify in this session (`new:<slug>`
  for a new game, or none for framework or docs work). Read the rules first if you like; if the request doesn't name
  the games, ask before any plan, edit or file-changing command, and state the scope back. It never widens by inference. (Games are separate plugins; one task must not drift into
  another.)
- **Setting up a checkout needs no scope:** installing the pinned lockfile (`npm install` or `npm ci`), copying `.env.example` to
  `.env`, running the service, the build and the checks change no tracked file, so they are neither game nor framework
  work (`docs/DEVELOPMENT.md`, section 1). The scope applies as soon as a tracked file would change. (Setup only
  readies the machine.)
- **Check the setup at the start of a task:** `npm run env:check` (Claude Code runs it when a session starts, and it
  prints only what needs doing). On a problem, fix it with the `dev-setup` skill's step for it, and when the branch is
  behind `development`, run `npm run sync` (Git, below), before other work. (Checkouts
  drift: a pull changes the packages, Node is upgraded, hooks are off.)
- **Modify only the scope's paths** (`docs/DEVELOPMENT.md`, section 2): the games' folders (their
  `GAME.md` and `NOTES.md` included) and their own catalog lines. Read anything; edit nothing else. (Everything else is shared.)
- **Framework, sweeping and dependency changes need the user's yes first**, one change at a time, proposed with the
  `game-change-request` skill: anything outside the scope's paths, a change to the contract, skins, routing, assets
  pipeline or tooling, the same change across games, and adding, removing or upgrading any package. Installing the
  pinned lockfile is not a change. (They reach every game and VCW: the owner decides them.)
- **An architectural or framework change goes in its own PR**, apart from the game work, even when the game needs it:
  dependency changes too. It lands first and passes the checks on its own; the game's PR follows: a `framework/<topic>`
  branch and PR into `development`, then the game's branch (AGENTS.md, Git). (It is reviewed for every game and VCW, and can
  be reverted or sent to VCW alone.)
- **A game's logic changes only when the user asks** for that game; a port keeps its logic and look. (Prototypes are
  judged on both.)
- **Never weaken a check to pass it:** no unexplained suppressions, skipped tests, loosened assertions, check
  exceptions or `--no-verify` (`guards:check` catches some). (The checks are the guardrails.)
- **End every hand-off with the scope check:** `npm run scope:check`, with the scope's games and approvals kept in
  `.scope.json` (`game-scope`; `docs/DEVELOPMENT.md`, section 8). (The user sees what was touched.)

### Skills

Step-by-step procedures, in the open Agent Skills format, under `.agents/skills/<name>/SKILL.md`. Agents reported to
discover skills there (Codex, Cursor; not yet tried here) use them directly; any other agent reads the file named here when the task matches. Claude Code finds
them through stubs in `.claude/skills/` that point at the same files.

| Skill                 | Read it when                                                                          |
| --------------------- | ------------------------------------------------------------------------------------- |
| `dev-setup`           | Setting up a checkout: packages, settings, the service, DVC and rclone for the assets |
| `game-scope`          | Starting any task, the scope changes, and before handing off                          |
| `game-change`         | Changing a game in scope: rules, panel, skins (new ones too), wording, tables, tests  |
| `game-new`            | Adding a game, new or ported from a prototype                                         |
| `game-assets`         | Adding or changing a game's files, art and sounds, or DVC sources                     |
| `game-verify`         | Playing a game in the browser after a change                                          |
| `game-change-request` | Something needs the framework, another game or a package change                       |
| `game-review`         | Reviewing a change before handing off, committing or opening a PR                     |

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
- **SDK** (`packages/sdk`): a copy of VCW's `@casino/sdk`. `src/` is VCW's and is never edited here; our additions (the
  panel contract) are in `packages/shared/src/panel.ts`, proposed to VCW (see `packages/sdk/SOURCE.md`).
- **Assets**: sources are versioned with DVC in the team's Google Drive folder (named in `tools/assets.drive.json`) through rclone, never in git; delivery files are
  loose files under `<media URL>/<slug>/<version>/`.

## Local layout

```
services/    game: the Fastify service, which mounts Next
apps/        web: the Next.js app (hub, panel host, site skin, i18n)
packages/    sdk: the plugin contract (VCW's copy); shared: the framework's rules and the panel contract
catalog/     the one list of games
games/       one folder per game, named by its slug, with its GAME.md
tools/       checks, launchers and the asset tooling, run as TypeScript by Node 24
docs/        ARCHITECTURE.md, TODO.md, DEVELOPMENT.md, and templates/GAME.md for the games' documents
.agents/     skills: the agents' shared procedures (stubs for Claude Code in .claude/skills/)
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
npm run check        format, lint, type checks, tests, seams:check, docs:check, guards:check, validate:env and build:
                     the pre-commit hook runs it
npm test             Vitest, then Jest for services/game
npm run sync         takes in the latest origin/development: rebases a branch never pushed, merges into a pushed one
npm run env:check    this checkout's setup: Node, packages against the lockfile, git hooks, tech-core (fast; also
                     before npm run dev, first in check, after a pull or checkout, and at a Claude Code session's start)
npm run seams:check  no game named in framework code, no colours outside tokens
npm run validate:env the settings in .env (see .env.example), against the catalog
npm run docs:check   each game's GAME.md against the template, its figures against its code (in check)
npm run docs:write   rewrites the GAME.md figures blocks from each game's figures.ts (no prose)
npm run guards:check  suppressions with reasons, no skipped tests, pure engines, skills in step (in check)
npm run new:game -- <slug>  a new game, copied from the sample game (catalog/template.ts), with its catalog lines
npm run scope:check [-- <slugs|none> --approved <path|package:name>…]  changed files against the scope in .scope.json
npm run sdk:diff     compares packages/sdk with VCW's committed copy: only when the user asks
npm run assets:build builds each game's asset keys into dist/media and moves its pin (commit assets.lock.json)
npm run assets:report each game's pin, whether it is built here, and its sizes
npm run doctor       checks the artist tools and the drive connection (changes nothing)
npm run assets:pull -- <slug>    also assets:status, assets:add, assets:push: a game's sources, through DVC
```

Some commands are a person's to run, never an agent's: see "Publishing, spending and secrets" below.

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
  code first needs it, and as an agent only after the user's yes (`docs/DEVELOPMENT.md`, section 4). (Owner's
  decision.)
- Versions are pinned exactly (`.npmrc` has `save-exact`). (tech-core.)
- Tests: Jest in `services/`, Vitest everywhere else, as in VCW. (VCW's copied SDK and game tests import Vitest.)
- Framework versus content: nothing in `services/`, `packages/`, `tools/` or `apps/` may name a game, except
  `catalog/`. (Games are plugins; `seams:check` enforces it.)
- Styles use tokens only: Tailwind's theme holds only the `--skin-*` tokens, and colours are written only in the site
  skin (`packages/shared/src/site.ts`) and the games' skins. (Skins restyle every panel; `seams:check` enforces it.)
- Every user-facing string goes through `t()`: the site's in `apps/web/src/i18n/en_US.ts`, a game's in its own
  `i18n/en_US.ts` with keys starting `<slug>.`. (tech-core; skins override a game's wording by key.)
- `packages/sdk/src` is VCW's: never edit it. (It is a copy to be kept in step.) Run `npm run sdk:diff`, which
  compares it with VCW's checkout, only when the user asks; `npm run check` leaves it out. (Owner's decision,
  2026-12-09: VCW's checkout moves on its own, and its changes blocked commits here.)

### Assets

- Source assets never go in git. Artists commit their own sources through DVC; the dev setup is automated. (Git LFS
  storage is limited.) The one exception is hello's few hundred bytes of hand-made SVG in `games/hello/assets/src`, so
  the pipeline runs without the drive. (Owner's decision, 2026-12-07.)
- A panel gets its files through `PanelProps.assets`, by its own keys, never by a skin's file (a skin swaps keys);
  every key it asks for is in its game's `assets/keys.ts`. (A missing key is a bug, counted in `window.__mediaMisses`.)
- Download checksums in `tools/tools.lock.json` come only from the publishers' own checksum files; a platform without
  one is left out, never guessed. (Setup refuses what it can't check.)
- Never hand-write `.dvc` pointer files or `.dvc/` config: DVC makes them. (They hold hashes of the data.)
- Uploads, when the upload tooling returns (it is shelved until there is a bucket), write only under the game's prefix
  and never change bucket policy or CORS. (The bucket is shared.)

### Documents and scripts

- Everything written about the project goes in `docs/`: `ARCHITECTURE.md` (how it is built and why, kept true),
  `TODO.md` (what is left; finished items removed) and `DEVELOPMENT.md` (how agents develop games). Standing rules go
  in this file; `CLAUDE.md` only imports it. Skills hold procedure only and link to the rules rather than restating
  them; each is changed in `.agents/skills/`, with its `.claude/skills/` stub's name and description kept the same.
  (Owner's rule, as in VCW; one source for each rule.)
- The exceptions are each game's own two documents, which travel with the game to VCW. Its notes,
  `games/<slug>/NOTES.md`: what changed from its prototype and why, what has run, and what is left to do (finished
  items removed). (A game change touches only its folder.) And its document, `games/<slug>/GAME.md`, which
  follows `docs/templates/GAME.md`: overview, mechanics, bets, limits and tables, payouts, RTP, and the RTP's levers.
  Its figures blocks are worked out from the game's code by its `figures.ts` and written by `npm run docs:write`, never
  by hand; its prose changes in the same change as the rules it describes. `docs:check`, in `npm run check`, fails on
  a missing section or a stale figure. (Owner's decision, 2026-12-08: each document always says what its game does.)
- A fixed command is an npm script run from the root: one program (`node tools/<name>.ts`), no shell operators, pass or
  fail in its exit code. (Scripts run the same for anyone and in CI.)
- Pull requests use the shared sections in `../tech-core/processes/pull-requests.md`.

---

## Product-specific guardrails

These add to tech-core's guardrails.

### Git

tech-core's branch model, with this repository's names; the procedure is in `docs/DEVELOPMENT.md`, section 10.

- **`development` is the trunk.** Every work branch starts from the latest `origin/development` and returns to it by a
  pull request. `main` takes `development` only through a person's release PR; `staging` goes between them once there
  is an environment. (Owner's decision, 2026-12-09, after tech-core's `development`, `staging`, `main`.)
- **Branch names:** `framework/<topic>` for framework, tooling and docs work; `<slug>/<topic>` for one game's work
  (`<slug>/new` for a new game). One branch per PR. (The name shows the scope.)
- **Start every session and task on the latest `development`:** `npm run env:check` says when the branch is behind
  (Claude Code's session hook fetches first and prints only what needs doing), and `npm run sync` then takes it in,
  before any other work. On a conflict, stop: resolve it when it is clearly yours, otherwise ask. (Work builds on what
  others have landed.)
- **Rebase only a branch that was never pushed;** a pushed branch takes `development` by a merge. `npm run sync`
  chooses. (A rebase of a pushed branch needs a force push.)
- Never commit unless asked, and never on `development`, `staging` or `main`. (tech-core's guardrails.)
- Push only your own work branch, only when the user asks in the session: never `development`, `staging` or `main`,
  and never with force. (tech-core's guardrails.)
- **A branch's asset sources are on the drive before it is pushed or its PR drafted:** `assets:status`, then
  `assets:push`, for each game whose `.dvc` files it changes. Where the drive isn't connected here, stop and say so
  instead. (Others can't pull them otherwise; the pre-push hook refuses a push with sources missing, but skips where
  DVC isn't set up.)
- Open a pull request into `development` only after the user has approved its exact title and body, in tech-core's
  sections (`PULL_REQUEST_TEMPLATE.md`); never merge one. (tech-core's guardrails.)
- Framework and game changes are separate branches and PRs, framework first (the game scope rules above). (Each is
  reviewed, reverted or sent to VCW on its own.)

### Publishing, spending and secrets

- Agents never run `tools/bootstrap.ps1` or `npm run setup`, nor an upload to the bucket when that tooling returns: a
  person does. (They install tools, sign in to Google, or publish.)
- Agents run `npm run assets:push -- <slug>` for the scope's games without asking, where the drive is connected, and
  say afterwards which files went up and their size; `assets:add` only records sources on this machine. (A push only
  adds files, each named by its content, and never changes or deletes one: decided 2026-12-09, a deviation from
  tech-core's review of outbound changes, `docs/ARCHITECTURE.md` section 12.)
- Never open or print secrets (`.env`, `.env.local`, `tools/assets.drive.json`, `.tools/rclone.conf`); report only
  whether they are set.
  (`.claude/settings.json` denies reading env files.)
- `tools/assets.drive.json` (the team's drive folder and OAuth client) is shared only among the project's developers
  and never committed; `tools/assets.drive.example.json` is its template. (Owner's decision, 2026-12-07.)
- No infrastructure as code for now. (Owner's decision.)

### Servers

- This repository's server is port 3300. Leave the other projects' servers alone. (They run side by side.)
