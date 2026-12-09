# game-demos

Browser game prototypes on one service, each game at its own path, built in the plugin shape of
virtual-casino-world (VCW) so a finished game moves there as a folder. Play chips only, guests only: nothing here is
real money.

| Game          | Path             | What it is                                         |
| ------------- | ---------------- | -------------------------------------------------- |
| Live Roulette | `/live-roulette` | European roulette with a filmed dealer             |
| Sprint Royale | `/sprint-royale` | A five-reel video slot with Free Spins and a bonus |
| High or Low   | `/hello`         | The framework's sample game; development only      |

Each game's rules, payouts and RTP are in its `games/<slug>/GAME.md`; its history and what is left in `NOTES.md`.

## Stack

- **Service:** Node 24, Fastify, with Next.js mounted in the same process, on one port (3300).
- **Web:** Next.js App Router, React, Tailwind v4 with design tokens only, a dictionary for all wording (`t()`).
- **Games:** TypeScript plugins on VCW's SDK (copied into `packages/sdk`), each with a pure rules engine, a server
  definition, a React panel, skins and wording.
- **State:** in memory (sessions, chips, fixed tables), polled over HTTP. Nothing persists across restarts.
- **Assets:** sources in DVC on the team's Google Drive (through rclone), never in git; delivery files built per game
  and version.
- **Checks:** strict TypeScript, ESLint, Prettier, Vitest and Jest, plus the repository's own checks; Husky runs them
  all before every commit.

## Setup

Works on Windows, macOS and Linux (x64 or arm64). You need git and Node 24 or later: the installer from nodejs.org,
or on macOS Homebrew (`brew install node@24`), or a version manager such as nvm or fnm. On Windows,
`tools\bootstrap.ps1` can also fetch a checked, portable Node (see below).

```sh
git clone https://bitbucket.org/sovrun/game-demos.git
cd game-demos
npm install
npm run dev
```

Then open <http://localhost:3300>. The defaults work without a `.env`; copy `.env.example` to `.env` to change them.
`npm run check` runs every check and the production build, as the pre-commit hook does.

Optional sibling checkouts, beside this repository:

- `../tech-core`: the team's shared guardrails and guides, which agents read when present:
  `git clone https://bitbucket.org/sovrun/tech-core.git ../tech-core` from this repository's root.
- `../virtual-casino-world`: VCW, which `npm run sdk:diff` compares `packages/sdk` against when asked (it skips
  without it, or set `VCW_DIR`; `npm run check` doesn't run it).

Agents set a checkout up with the `dev-setup` skill (`.agents/skills/dev-setup/SKILL.md`), one step at a time.

### Artists and anyone working on assets

Game sources (art, sound) live in DVC on the team's Google Drive, reached through rclone. Getting them needs the
shared drive config, `tools/assets.drive.json`, from a lead (it is never committed; `tools/assets.drive.example.json`
shows its shape), a Google Workspace account the folder is shared with, and a git identity (`git config user.name`,
`user.email`). Then, with Node 24 installed, on any platform:

```sh
npm run setup
```

On Windows without Node, this fetches the pinned Node first and then runs the same setup:

```powershell
powershell -ExecutionPolicy Bypass -File tools\bootstrap.ps1
```

Setup puts the pinned uv, rclone, Python and DVC into `.tools/` (each download checked against
`tools/tools.lock.json`), has you sign in to Google in the browser, and checks the account and the drive folder. It is
safe to run again. `npm run doctor` reports the state of all that without changing anything. Day to day, with a
game's slug:

```sh
npm run assets:pull -- live-roulette
npm run assets:build -- live-roulette
```

`assets:status`, `assets:add` and `assets:push` work the same way; commit the `.dvc` files with git as usual. Setup
has run on Windows only so far; on macOS and Linux its tools are pinned but it hasn't run yet. Details:
`docs/ARCHITECTURE.md`, section 9.

## Scripts

Run from the repository root.

| Script                             | What it does                                                                     |
| ---------------------------------- | -------------------------------------------------------------------------------- |
| `npm run dev`                      | The service, hub and games on port 3300, Next in dev mode                        |
| `npm run build`, `npm start`       | The web app's production build, then the service serving it                      |
| `npm run check`                    | Everything below that checks, plus the build: the pre-commit hook runs it        |
| `npm run sync`                     | Takes in the latest `origin/development` (rebase if never pushed, else merge)    |
| `npm run env:check`                | This checkout's setup: Node, packages, git hooks, tech-core; runs on its own too |
| `npm test`                         | Vitest, then Jest for the service                                                |
| `npm run lint`, `format`           | ESLint; Prettier (`format:check` only checks)                                    |
| `npm run typecheck`                | TypeScript across the workspaces                                                 |
| `npm run seams:check`              | No game named in framework code, no colours outside tokens                       |
| `npm run guards:check`             | Suppressions have reasons, no skipped tests, pure engines, skills in step        |
| `npm run docs:check`               | Each game's `GAME.md` against the template, its figures against its code         |
| `npm run docs:write`               | Rewrites the `GAME.md` figures from each game's `figures.ts`                     |
| `npm run validate:env`             | The `.env` settings, against the catalog                                         |
| `npm run sdk:diff`                 | `packages/sdk` against VCW's committed copy, when asked: not in `npm run check`  |
| `npm run new:game -- <slug>`       | A new game, scaffolded from the sample game, with its catalog lines              |
| `npm run scope:check`              | Changed files against an agent's game scope (`docs/DEVELOPMENT.md`)              |
| `npm run deps:check`, `deps:audit` | Packages with newer versions than pinned (informs only); `npm audit`             |
| `npm run assets:build`             | Builds each game's assets into `dist/media` and moves its pin                    |
| `npm run assets:report`            | Each game's pin, whether it is built here, and its sizes                         |
| `npm run setup`, `doctor`          | Artist tools and the drive connection (above)                                    |

## Settings

All optional; `.env.example` documents each one and its default.

| Variable                | Default     | What it sets                                                               |
| ----------------------- | ----------- | -------------------------------------------------------------------------- |
| `PORT`                  | `3300`      | The service's port (3000, 3100, 3101 and 3200 belong to other projects)    |
| `HOST`                  | `127.0.0.1` | The interface; `0.0.0.0` in a container or for phones on the network       |
| `GAMES_ENABLED`         | `*`         | Which games run: `*`, `none` or slugs (dev-only games never in production) |
| `GAME_SKINS`            | empty       | A skin per game, `<slug>=<skin>,...`                                       |
| `NEXT_PUBLIC_MEDIA_URL` | `/media`    | Where browsers read game assets (baked in at build time)                   |
| `LOG_LEVEL`             | `info`      | The service's log level                                                    |

## How it fits together

```
services/game   the one process: the game API (/api), media (/media), and Next for every page
apps/web        the hub at /, and /<slug>/t/<tableId>: a game's panel, full screen, in the table's skin
packages/sdk    VCW's plugin contract, copied as is; packages/shared: our additions and the framework's rules
catalog/        the one list of games; the only framework code that names one
games/<slug>    one game: rules/, server/, web/ (its panel), skins/, i18n/, assets/, GAME.md, NOTES.md
tools/          the checks, the scaffold and the asset tooling, run by Node 24
```

The server decides everything: a panel sends intents and draws the table state it is given, polling over HTTP. Games
are plugins: framework code never names a game, panels style themselves with skin tokens only, and every string goes
through `t()`, so a skin can restyle and reword a game without touching it. More in `docs/ARCHITECTURE.md`.

## Docs

- `docs/ARCHITECTURE.md`: how it is built and why.
- `docs/TODO.md`: what is left to do.
- `docs/DEVELOPMENT.md`: how AI agents develop games here, carried out by the skills in `.agents/skills/`.
- `AGENTS.md`: the standing rules, for people and agents (`CLAUDE.md` imports it).

## Working in the repository

- `development` is the trunk. Start each piece of work on its own branch from it, named `framework/<topic>` or
  `<slug>/<topic>`: `git switch -c <name> origin/development`. It goes back by a pull request into `development`;
  `main` takes `development` only through a release PR.
- At the start of a session, `npm run sync` takes in the latest `development` (a branch never pushed is rebased, a
  pushed one merges it); `npm run env:check` says when it's needed.
- Framework changes go in their own branch and PR, landed before the game work that needs them.
- Every commit runs `npm run check`; don't skip it (`--no-verify`). Never force-push.
- Pull requests use tech-core's sections, in `PULL_REQUEST_TEMPLATE.md`: Summary, Test plan, Config / env.
- Agents work within a game scope you give them; they commit, push their own branch or open a PR only when you ask,
  and never touch `development`, `staging` or `main` directly: see `AGENTS.md`, Git.
