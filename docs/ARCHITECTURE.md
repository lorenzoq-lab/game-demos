# game-demos: architecture

Written on 2026-12-07. **Status:** phases 1 (repository setup), 2 (skeleton, with skins) and 3 (assets, sections 8 and 9)
are built, and the artist setup in section 9 has run on one machine. live-roulette (section 13) and sprint-royale
(section 16) are moved over. `packages/sdk/src` was re-synced to VCW after VCW's Prettier commit (`d349922`, formatting
only). What is still to do, and in what order, is in [TODO.md](TODO.md).

## 1. Purpose

game-demos is the **staging area for virtual-casino-world** (VCW, `D:/Projects/virtual-casino-world`). Games are built
and tested here as standalone browser games, in the shape VCW's plugins take, so that moving a game into VCW means
moving its folder.

- One repository and one service. Each game has its own folder in the repository and its own URL path in the service.
- A simple game hub at `/` lists the games.
- Existing prototypes are rewritten onto the shared framework. **live-roulette** (from `roulette-demo`) comes first.
- Large source assets stay out of git.
- The repository follows tech-core (`D:/Projects/tech-core`, `../tech-core` from here) and VCW's conventions. Every
  deviation is written down (section 12).

## 2. Decisions

| Area               | Decision                                                                                                                                                                                                              |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend           | Next.js 16 App Router, React 19, strict TypeScript                                                                                                                                                                    |
| Backend            | Fastify with Next mounted in the same process (tech-core's `single-process-poc.md`), the backend guide's layout, Awilix (`InjectionMode.CLASSIC`), Zod, Pino                                                          |
| Game contract      | A copy of VCW's `@casino/sdk` in `packages/sdk`. Games are plugins with a server-side `GameDef`                                                                                                                       |
| Gameplay authority | The server: rules, randomness, bets and ledger. Play chips only, guests only                                                                                                                                          |
| Real-time          | Table state is polled (tech-core's frontend guide and VCW). No WebSockets until polling is measured too slow                                                                                                          |
| Tables             | A fixed list per game, opened at startup                                                                                                                                                                              |
| Assets (delivery)  | One uniform kind: loose files in per-game versioned folders with a manifest, in VCW's delivery format                                                                                                                 |
| Assets (sources)   | DVC through `rclone serve webdav`, stored in the team's Google Drive folder (named in `tools/assets.drive.json`), signed in with Workspace accounts. Artists commit, with an automated setup; tools kept in `.tools/` |
| Tests              | As in VCW: Jest in `services/`; Vitest everywhere else (`packages/*`, `games/*`, `apps/web`), with React Testing Library for web code                                                                                 |
| Versions           | Exact pins, matching VCW: Next 16.2.6, React 19.2.6, TypeScript 5.9.3, Fastify 5.6, Vitest 4.1.7, Jest 30                                                                                                             |
| Skins              | Several per game, chosen per table or deployment, over the site skin; tokens, wording, sound and art (section 15)                                                                                                     |
| Infrastructure     | Out of scope for now ([TODO.md](TODO.md))                                                                                                                                                                             |

## 3. How requests are routed

```
one Node process, one port (services/game/src/main.ts)
├─ /                                 → Next: game hub
├─ /api/health/status, /ready        → Fastify: liveness / readiness
├─ /api/session, /api/me             → Fastify: guest sessions, chip balance
├─ /api/tables, /api/tables/:id      → Fastify: table list; poll a table (GET), act at it (POST)
├─ /media/<slug>/<version>/<key>     → dev only: serves dist/media, as the CDN does in deployments
├─ /<slug>/api/*                     → Fastify: optional game-specific routes beyond the table API (none yet: 404)
├─ /<slug>/ws                        → reserved (push, if polling is ever measured too slow): upgrades refused
├─ /<slug>/_/*                       → reserved for future shared per-game features (404)
└─ /<slug>/…                         → Next: game pages (/<slug>/ joins a table, /<slug>/t/<tableId> joins that table)
```

- **Slugs:** lowercase-kebab, unique. Reserved: `api`, `world` (VCW's world socket), `media`, and anything starting
  with `_`, which also covers Next's `/_next/*`.
- **Checked at start-up and in tests:** slugs follow the rules; table ids start with their game's slug; every enabled
  game has valid metadata; every game in the catalog has a panel. The game pages are two dynamic routes for every game,
  `app/[slug]/page.tsx` and `app/[slug]/t/[tableId]/page.tsx`, so no page sits under a game's `api`, `ws` or `_` path
  (Next attaches its own WebSocket upgrade listener); the service answers those paths before Next.
- **Enabled games:** `GAMES_ENABLED` lists them per environment (`*` for all, `none`, or slugs). A disabled game's pages, API and tables don't exist,
  and it isn't on the hub.

## 4. Repository layout

```
services/
  game/                       Fastify + Next in one process: sessions, ledger, tables, plugin registry, health
                              src/config, di, modules/<feature>, routes, services, shared (tech-core backend layout)
apps/
  web/                        Next 16: hub, error/not-found, panel host (src/panel-host), site skin, i18n
    src/app/page.tsx          game hub
    src/app/[slug]/           page.tsx (joins a free table), t/[tableId]/page.tsx (the panel from catalog/panels.ts, in the host)
catalog/                      @game-demos/catalog: the one list of games (index.ts), their hub images (cards.ts) and
                              their panels' loaders (panels.ts, one chunk per game)
packages/
  sdk/                        copy of VCW's @casino/sdk (SOURCE.md records the commit)
  shared/                     @game-demos/shared: the panel contract proposed to VCW (panel.ts), paths, game metadata
                              and catalog checks, tokens, skins, site skin, settings (GAMES_ENABLED, GAME_SKINS), hub
                              order, asset keys and manifests
games/<slug>/                 package @casino/game-<slug>
  index.ts                    the plugin: { id, kind, def }
  rules/                      pure engine and its tests
  server/                     GameDef: how the game service runs it
  table/                      only for 3D table games (geometry, dealer station)
  web/                        the game's React UI, written as a panel
  skins/                      default.ts and the other skins, skins.ts (the list, and the colour slots)
  i18n/en_US.ts               the game's wording, keys starting with <slug>.
  meta.ts                     staging only: hub card, fixed tables (each may name a skin)
  thumbnail.svg               hub card image
  GAME.md                     the game's document (docs/templates/GAME.md), its figures blocks generated from:
  figures.ts                  the document's figures, worked out from the rules (docs:check, section 11)
  assets/                     keys.ts and assets.ts (the keys and the pin, for the catalog), src.dvc, generated.dvc,
                              src/, generated/ and build/ (gitignored, except hello's src/)
  dvc.yaml                    processing steps into assets/build/, where a game has them (none yet)
  assets.lock.json            the pinned asset version
tools/                        check, typecheck, test, seams:check, guards-check, scope-check, validate:env, sdk:diff;
                              game-docs (docs:check, docs:write), assets-build,
                              -report (tsx); setup.ts, assets.ts, bootstrap.ps1, tools.lock.json, assets.drive.example.json
                              (plain Node, built-in modules only)
dist/media/                   gitignored: built asset versions, served at /media locally
docs/                         ARCHITECTURE.md, TODO.md, DEVELOPMENT.md (how agents develop games), reports/,
                              templates/GAME.md (each game's document)
.agents/skills/               the agents' shared skills, one SKILL.md each (open Agent Skills format)
.claude/skills/               a stub per skill, pointing at .agents/skills/, for Claude Code
.tools/                       gitignored: pinned Node (if needed), uv, Python, DVC, rclone, rclone.conf
```

Boundaries:

- `web/` and `server/` never import each other (ESLint `no-restricted-imports`). What both sides need goes in `rules/`
  or `meta.ts`.
- No game package imports another.
- `seams:check` fails when framework code (`services/`, `packages/`, `tools/`, `apps/`) names a game, as in VCW:
  games reach the framework only through `catalog/`. It also fails on a colour written outside the token definitions
  (the site skin and the games' skins).

## 5. The game contract

```ts
// games/<slug>/index.ts: what moves to VCW
export const liveRoulettePlugin: TablePlugin = {
  id: GAME_ID, // "live-roulette"
  kind: "table", // VCW's own kind; a kind for 2D panel games is still a proposal (docs/TODO.md)
  def: liveRouletteGame, // GameDef from server/
};
// The panel is not part of the plugin: catalog/panels.ts loads it from web/.

// games/<slug>/meta.ts: stays in game-demos
export const meta = defineGameMeta({
  slug: "live-roulette",
  titleKey: "live-roulette.meta.title", // keys start with the slug
  summaryKey: "live-roulette.meta.summary",
  mode: "multi", // 'single' | 'multi': hub badge
  listed: true,
  order: 10,
  tables: [
    { id: "live-roulette-1" },
    { id: "live-roulette-2", skin: "burgundy" },
  ],
});

// catalog/cards.ts: the hub card's image, kept apart because the service can't import images
export const thumbnails = { "live-roulette": liveRouletteThumbnail };
```

- **`GameDef`**, as in VCW: `create`, `parse`, `apply`, `tick`, `view`, `seatOf`, `players`, `deadline`, `ref`,
  `summary`. The engine is pure; the service passes the clock and a cryptographic RNG in; chips move only through
  `chipsCommitted` and `chipsPaid` events in the ledger.
- **Panels:** `web/` exports a component taking the table view, names, balance and an `act(action)` callback. It doesn't
  depend on Next routing, so the same component mounts in VCW's rail or 2D panel; here a route shows it full screen, with
  no bar or frame of the site's around it, and does the polling. Only a problem (the server out of reach, the table
  gone, files that won't load) shows a notice, floated over the game.
- **Registry:** `services/game` takes the catalog filtered by `GAMES_ENABLED`, opens each game's fixed tables, and names
  no game. It checks the whole catalog (slugs, table ids, skins, wording keys, asset pins) and `GAME_SKINS` before
  listening, and refuses to start on any problem.
- **Panel props** (`@game-demos/shared/panel`, proposed to VCW): the view, names, player id, balance, the server's clock, `act`, the
  last refused action's message, `t`, and the game's files (`assets`: preloaded files by key, after the skin's swaps; others streamed or read by key).
- **SDK copy:** `packages/sdk/SOURCE.md` records the VCW commit it was copied from and lists each addition with its
  reason. Copied files are never edited in place, and Prettier and ESLint skip `packages/sdk/src`; additions go in
  `packages/shared` (the panel contract in `src/panel.ts`), linted as usual. `npm run sdk:diff` compares the copy with VCW's committed
  `packages/sdk` at its HEAD (`--ref` for another; `VCW_DIR` for another checkout; skipped when VCW is absent) and
  runs in the pre-commit hook, so a change to VCW's SDK blocks commits here until the copy is synced. A sync from VCW is
  its own commit.

## 6. Game hub (`/`)

- A server component reading every game's metadata and the server-only `GAMES_ENABLED`: no API call, no client-side
  fetching.
- One card per enabled game with `listed: true`: thumbnail, title, summary, single- or multiplayer badge, linking to
  `/<slug>/`. Ordered by `order`, then title. All text through i18n keys.
- Not in v1: live player counts (a later `/api/hub`).
- Stays in game-demos. In VCW the world and its directory play this role.

## 7. Tables and sessions

- At start-up the service opens every listed table of every enabled game. All state is in memory: a restart clears
  sessions, chips and tables.
- Guests only: a session gets a name and a play-chip balance. Chips can never be bought.
- `/<slug>/` joins the first table with a free seat; `/<slug>/t/<tableId>` joins that table; when all are full, the page
  says so.
- Clients poll `GET /api/tables/:id`. `TableResponse` carries a version, the turn deadline and the server's time.
- **One seat per player, heard from per table:** a player sits at one table at a time. Each table notes when it last
  heard from each player (a read of the table or an action at it). Sitting at a new table first stands the player up,
  through that game's own `leave`, at any table that hasn't heard from them for 10 s (`AWAY_MS`), so a closed page
  doesn't hold the player there; sooner, the sit is refused (409) and the panel shows why. A `leave` that is refused
  or would take chips is not forced. A seated player a table hasn't heard from for two minutes (`ABSENT_MS`) is stood
  up there by the sweep, whatever they do at other tables.

## 8. Assets: delivery

```
${NEXT_PUBLIC_MEDIA_URL}/<slug>/<version>/manifest.json      every key: length, type, SHA-256 (and the brotli size)
${NEXT_PUBLIC_MEDIA_URL}/<slug>/<version>/<asset key>
```

VCW's loose-file format, a folder per game. The rules are in `packages/shared/src/assets.ts`; the tools are
`tools/assets-build.ts` and `assets-report.ts` (run with tsx).

- **Keys:** each game lists its keys in `assets/keys.ts`: lowercase paths (a-z, 0-9, `.`, `_`, `-`) with a known
  extension, so they need no URL encoding. The game's preload list and its skins' swaps name keys (section 15), and the
  catalog check fails on one the game doesn't list.
- **Build:** `npm run assets:build [-- <slug>]` finds each key in `games/<slug>/assets/build/`, `generated/` or `src/`
  (a key in two of them is an error), stops on a missing key without writing anything, and writes
  `dist/media/<slug>/<version>/` through a `.partial` folder.
- **Version:** `YYYYMMDD-HHMMSS-<12 hex>`: the UTC time the files were first built and a hash of every key and its
  contents. Building the same files again keeps the version. A version's folder never changes and is cached as
  immutable.
- **The pin:** `assets.lock.json` holds the version, the format and a hash of the keys; `assets:build` moves it, and it
  is committed with the code. The service refuses to start when a game's `keys.ts` no longer matches its pin, a test
  checks the built manifest against the pin when `dist/media` has it, and the browser refuses a manifest of another
  version, game or format. `npm run assets:report` shows each pin, whether it is built here, and its sizes.
- **Compression:** brotli at level 11 at build time for compressible types (SVG, JSON, text, glTF), kept as a `.br`
  file beside the original and served with `Content-Encoding: br`. Already-compressed files (mp4, mp3, jpg, png,
  webp, woff, woff2) are kept as they are, since an encoded video can't be seeked.
- **Local serving:** with `NEXT_PUBLIC_MEDIA_URL=/media` (the default) the service serves `dist/media` itself
  (`services/game/src/modules/media/media.ts`): only the manifest and the keys it lists, never a path built from the
  URL; the brotli copy where the browser takes it, gzip made on the fly where it doesn't (plain HTTP on the LAN, where
  phones are tested), and range requests on files stored as they are. A damaged manifest or a listed file missing on
  disk answers 404 and never stops the process. A container gets `dist/media` mounted at `/app/dist/media`: the image
  holds no assets (`.dockerignore`).
- **Reading:** the panel host (`apps/web/src/panel-host/media.ts`, `use-assets.ts`) loads the pinned manifest, then
  the game's preload list (`GameAssets.preload`, in `assets/assets.ts`), each key after the table's skin's swaps,
  and hands the panel `PanelProps.assets`: `file(key)` gives a preloaded key's object URL once loaded, `bytes(key)` any
  file's bytes, and `url(key)` a plain URL for video and audio the browser streams and seeks. A panel that asks
  `file()` for a key the game doesn't preload gets null and a console error. Downloaded files are kept in Cache Storage under their SHA-256,
  one cache per game, so a new version only fetches changed files; files the pinned manifest no longer has are dropped.
  Without Cache Storage (plain HTTP on a phone, some private windows) every visit reads the network. A file that
  can't be loaded shows a notice above the panel.
- **A missing key is a bug:** a key the manifest doesn't list is logged and counted in `window.__mediaMisses`.
- **Settings:** `NEXT_PUBLIC_MEDIA_URL` (an http(s) URL or a root-relative path, no trailing slash; `/media` by
  default) is validated by `validate:env` before the build and baked in at build time.
- **Upload: shelved until there is a bucket.** An `assets:upload` command (a person's to run) was written and
  unit-tested but never run, and was taken out with its S3 client so as not to carry it untried: it is in git history
  up to commit `f51ae33` (`tools/assets-upload.ts`, `tools/lib/upload.ts`, `tools/lib/s3-store.ts`, and the `S3_*`
  settings in `.env.example`). It uploaded the pinned version from `dist/media` under `${S3_PREFIX}/<slug>/<version>/`
  after checking every file against the manifest, manifest last, and its client could only head, get, put, copy and
  list objects: never create a bucket or set its policy or CORS, which on a shared CDN bucket replace every other
  app's settings (tech-core `infrastructure/s3.md`). Whoever manages the bucket makes the prefix readable and sets
  CORS.
- **Integration with VCW:** a game's keys move under a per-game namespace in VCW's deployment manifest, to be agreed with
  VCW's asset step A3 when it is designed.

## 9. Assets: sources and artist setup

- **Per game:** `assets/src.dvc` (hand-made sources); `assets/generated.dvc` (ElevenLabs and AI output, never
  regenerated automatically); later, `dvc.yaml` (processing steps into `assets/build/`; none yet: live-roulette's
  dealer clip tools are the first planned, `docs/TODO.md`). The pointer files are made by DVC (`npm run assets:add`),
  never by hand.
- **Exception:** hello's sources are two hand-made SVGs of a few hundred bytes, committed in `games/hello/assets/src/`
  (owner's decision, 2026-12-07), so the asset pipeline runs on a fresh clone and in CI without the drive. Every real
  game keeps its sources in DVC.
- **Storage:** the team's Google Drive folder, named in `tools/assets.drive.json`, with DVC's store at its root.
  Developers and artists can edit it, the CI service account only read it, and one or two leads manage it. Nobody
  edits it by hand. `tools/assets.drive.json` is the team's shared config: the folder's ID (`folderId`, rclone's
  `root_folder_id`), the rclone remote's name, the team's OAuth client (`clientId`, `clientSecret`) and, optionally,
  a Workspace domain to hold accounts to (`workspaceDomain`). It is a secret file, shared only among the project's
  developers and never in git (owner's decision, 2026-12-07): it is ignored, kept out of the Docker build context and
  of agents' reach (`.claude/settings.json`, `.cursorignore`), and the history was rewritten so no commit ever held
  it. `tools/assets.drive.example.json`, committed, is its template. Without it, setup installs the tools and stops
  with the reason, `doctor` reports it, and the asset commands and the pre-push check skip; no message quotes its
  values. Whether the folder sits in a shared drive or in
  someone's My Drive, the settings are the same: rclone 1.76.0 asks Drive for items from all drives (read in its
  source, not yet run against a folder inside a shared drive).
- **Sign-in:** each person signs in with their own individual Google Workspace account: an OAuth sign-in in the
  browser, through the team's Google Cloud OAuth client, a Desktop app set to Internal, so Google lets only the
  Workspace's users sign in. Its ID and secret are in the shared config, so nobody enters anything; the client alone
  gives access to nothing without a person's sign-in. rclone's own shared client isn't used: rclone 1.76.0 says it is being
  retired and stops working during 2026, and with no client rclone asks for one. After the sign-in setup asks Google
  Drive which account the connection acts as (`about.get`, allowed by the drive scope, with the token rclone keeps,
  never printed) and shows it. If `workspaceDomain` is set, an account outside it is refused (one exact domain:
  secondary domains or subdomains are refused too). Who may use the sources is decided by who the folder is shared
  with; a CI service account would need its own way in, outside setup.
- **Setup:**
  - `tools/bootstrap.ps1` needs only git and Windows PowerShell 5.1. When no Node 24 is on `PATH` it downloads the
    portable Node pinned in `tools/tools.lock.json` into `.tools/node`, checks its SHA-256 before unpacking, then runs
    setup with it.
  - `npm run setup`, safe to run again, asks nothing. It installs what is missing into `.tools/`: uv and rclone, each
    download checked against the SHA-256 in `tools/tools.lock.json` (copied from the publishers' own checksum files)
    before it is unpacked; the pinned Python, through uv, which checks its own downloads; DVC with WebDAV support,
    through uv, pinned by version but not by hash (its Python dependencies aren't hash-locked yet: `docs/TODO.md`).
    Then the drive's section in `.tools/rclone.conf`, written from the shared config alone (the team's client, the
    team's folder as its root, the drive scope; setup refuses while the config has no client); `rclone config
reconnect --auto-confirm` for the person's own sign-in, also when the connection exists but has no sign-in yet
    (the flag takes the defaults of rclone's questions: use the browser, replace an earlier sign-in, don't make it a
    shared drive's connection); the account check; the folder check (Drive's `files.get` on `folderId`, with all
    drives: listing the folder through rclone can't tell an empty folder from one the account can't see; a read-only
    folder fails, as pushing needs to add files; and as Drive often shows a folder shared by link only once the
    account has opened it, setup opens the link in the browser, waits for Enter and checks again, up to three times);
    `dvc init` with analytics off and the `drive` remote, if the repository has no `.dvc/` yet; and the git identity.
    `npm run setup -- --sign-in` signs in again, with another account for example. `npm run doctor`
    (`setup --check`) only reports, the signed-in account and the folder included.
  - The tools run with `.tools/` first on `PATH` and with `UV_*`, `RCLONE_CONFIG` and `DVC_NO_ANALYTICS` set, so the
    pinned tools are always the ones used.
  - The setup and asset wrappers (`tools/setup.ts`, `tools/assets.ts`, `tools/lib/toolbox.ts`) use only Node's
    built-in modules and syntax Node can strip (`tools/tsconfig.plain.json`), so artists don't need `npm ci`.
- **Daily:** `npm run assets:pull`, `assets:status`, `assets:add` and `assets:push` with a game's slug, then a normal git
  commit. For each run, rclone serves the team's folder over WebDAV on 127.0.0.1 with a user and password made
  for that run (hex: DVC's command line takes a value starting with `-` for an option), and DVC is pointed at it in `.dvc/config.local`. rclone gets the password in its environment; DVC gets
  it on its command line (`dvc remote modify --local`), where other local processes could see it while that command
  runs. It only opens the loopback server for that run, and is removed and rclone stopped when the run ends.
- **The pre-push hook:** git runs the hooks in `.husky/_` (`core.hooksPath`), so hooks DVC would write to `.git/hooks`
  never run and `dvc install` isn't used. `.husky/pre-push` runs `node tools/assets.ts pre-push`, which fails a push
  whose DVC-tracked sources aren't on the drive, and skips the check where DVC isn't set up.
- **What has run:** the checks, the tests of every decision these scripts make (`tools/lib/toolbox.test.ts`), the
  wrappers' usage and skip paths, `doctor`, and a parse of `bootstrap.ps1`. A person has run setup on one Windows
  machine, with the team's client and folder: `doctor` reports the pinned tools, the drive connection, the signed-in
  Workspace account, the team folder (writable) and DVC in the repository. A sync round trip ran there on
  2026-12-07 with a throwaway game and a 49-byte file: `assets:add`, `assets:status` (rclone served the folder on
  loopback, DVC reached it, the per-run password was removed and rclone stopped afterwards), `assets:push` (2 files),
  then, with the local copy and cache removed, `assets:pull`, which restored the file byte for byte. Trashing the two
  pushed objects afterwards was refused (Drive's 403, insufficient permissions): the account can add files to the
  folder but not trash them, as a shared drive's Contributor can't. Push and pull need only to add and read files;
  removing objects from the store (`dvc gc --cloud`, or by hand) needs a manager. The first real sources followed the
  same day: live-roulette's `assets:add` and `assets:push` (93 objects, about 216 MB), after which `assets:status`
  reported the cache and the drive in sync. Then sprint-royale's (200 files, 47 MB): the first `assets:push` failed on
  2 files with a Windows socket error (`WinError 10038`), and running it again pushed those 2; `assets:status` then
  reported them in sync. A failed push is safe to repeat: DVC sends only what the drive lacks. Not run yet: `assets:pull` of real sources on another machine, the
  pre-push check with tracked sources (it runs once the `.dvc` files are committed), and setup on macOS or Linux.

## 10. Stack: always vs. when a game needs it

| From the start                                                                               | Added when a game needs it                |
| -------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Next, React, strict TypeScript; Fastify, Zod, Pino, Awilix                                   | TanStack Query                            |
| `src/env.ts` env schema with prebuild validation                                             | Zustand                                   |
| Tailwind v4 with design tokens only (a lint fails on colours outside tokens), light and dark | Base UI / shadcn (`base-nova`) components |
| i18n dictionary (`en_US.ts`, `t()`)                                                          | react-hook-form, nuqs, sonner             |
| ESLint 9 and Prettier per tech-core, Husky pre-commit                                        | OpenAPI docs and generated clients        |
| `error.tsx`, `not-found.tsx`, `next/font`                                                    | three.js (3D games)                       |

UI rules carried over from VCW: touch targets of at least 44 px; point and click; panels use tokens only, so VCW's
skins restyle them without changes.

How the skeleton is put together (phase 2):

- **Runtime:** the service runs its TypeScript with `tsx` (a runtime dependency, as tech-core's single-process guide
  and VCW do): the SDK uses extensionless imports and parameter properties, which Node's own type stripping refuses.
  `tools/*.ts` run on plain Node unless they import workspace code (`seams:check`, `validate:env` use `tsx`).
- **Settings:** one set of `.env` files at the repository root (`.env.example` lists every variable). The service
  loads them with `@next/env` before validating its schema (`services/game/src/config/env.ts`); `next.config.mjs`
  loads the same files for builds; the web app's schema is `apps/web/src/env.ts`. `validate:env` checks both and the
  catalog's settings, and runs before `next build`.
- **Service layout:** tech-core's `config/`, `di/` (Awilix, `InjectionMode.CLASSIC`, singletons), `modules/`
  (ledger, sessions, tables), `routes/`, `shared/` (error classes, Zod at the boundary). Routes are registered
  explicitly, and the container is used without `@fastify/awilix` and Zod without `fastify-type-provider-zod`: see
  the deviations in section 12.
- **Web:** server components resolve the game, its table and its skin; one client host (`src/panel-host/TableHost`)
  polls and acts. The site skin's tokens are rendered from `@game-demos/shared/site` into the root layout, light and
  dark. Fonts come from `next/font` (Geist, Geist Mono, and Cinzel, not preloaded, for skins that set it as their
  display font), which fetches them at build time.

## 11. Testing

- **Jest 30:** `services/` only (tech-core's backend runner). `@swc/jest` compiles TypeScript, the service's and the
  workspace packages' it imports, to CommonJS for Jest, so no `--experimental-vm-modules` is needed although the
  packages are ES modules. Tests import their globals from `@jest/globals`. Configured in
  `services/game/jest.config.mjs`. SWC also compiles the ES-module-only `cookie` 2 that Fastify's `inject()` loads
  (through `light-my-request`): Node can `require` it, Jest's module loader can't. API tests use `inject()` with a
  made-up game, so they load neither a real game nor Next.
- **Vitest 4:** everything else: `packages/*`, `games/*` (engines, `GameDef`s, panels) and `apps/web`, configured
  in the root `vitest.config.ts`. Web code adds React Testing Library and jsdom; tests sit next to the code, with
  explicit imports and dotted `data-testid` values. This is VCW's split: its SDK and game tests import Vitest, and
  games move there unchanged.
- `npm test` runs Vitest, then Jest. `npm run check` runs Prettier, ESLint, type checks (every script plain Node
  runs, listed in `tools/tsconfig.plain.json`, with `erasableSyntaxOnly` too, and one left out fails), both runners,
  `seams:check`, `docs:check`, `guards:check`, `validate:env`, the production build and `sdk:diff`, in that order
  (`tools/check.ts`, the one list). The pre-commit hook runs it. It passes with no `dist/media`, no DVC and no drive.
- **The games' documents:** each game has `GAME.md`, which follows `docs/templates/GAME.md` (overview, mechanics,
  bets, limits and tables, payouts, RTP, RTP levers), and `figures.ts`, whose `figures()` returns the Markdown of each
  `<!-- figures:<name> -->` block, worked out from the game's own constants and functions. `docs:check` (tsx, since it
  loads the games; in `check` and the pre-commit hook) fails on a missing document, a section missing or out of order,
  a section with no prose of its own, a template block missing or outside its section, and a block that differs from
  what `figures()` gives now, after Prettier; `docs:write` rewrites the blocks. Its rules are pure functions in
  `packages/shared/src/gameDoc.ts`, which also renders the tables so every game's read alike. The prose can't be
  checked: `scope:check` lists a game whose `rules/`, `server/`, `meta.ts` or `figures.ts` changed while its `GAME.md`
  didn't, for the reader. Where a game's RTP needs maths of its own (sprint-royale's `rules/rtp.ts`), a test holds
  them to the engine.
- **The agents' guardrails** (`docs/DEVELOPMENT.md`): `guards:check` (in `check` and the pre-commit hook; plain Node)
  fails on a suppression without a reason, a file-wide `eslint-disable` that names no rules, `@ts-ignore`, a focused,
  skipped or to-do test (also when the call is split across lines), a conditional one (`skipIf`, `runIf`) without
  its reason on the line above, randomness or the clock read in a game's `rules/` or `server/`, and skills out of
  step with their stubs and AGENTS.md's table of skills. The type check fails a workspace with a `package.json` and no `tsconfig.json`. `scope:check -- <slugs|none>`
  sorts the changes from `HEAD` to the working tree (or between `--base` and `--head` refs, for a commit or a branch)
  against an agent's game scope. It counts a package change only when the install changes: a new game's `react`,
  already in the lockfile at that version, is not one; any spec that isn't an exact version always counts. A game's
  own `package.json` and `tsconfig.json`, and lockfile changes that come with an approved package, are listed for
  review rather than passed. It stays out of `check` and the hooks, since only the session
  knows its scope. Both read git, so `npm run check` needs a git checkout; the Docker image runs neither (`.git` is
  left out of its build context). Their rules are pure functions in `tools/lib/guards.ts` and `tools/lib/scope.ts`,
  tested with made-up games; replaying sprint-royale's commit (`7a20606`) with its scope and the approved `woff` line
  passes.
- Framework tests: slug, reserved-path and table-id rules; metadata, skins (contrast in light and dark) and a panel for each game; the hub lists only enabled, listed
  games, in order; the asset manifest matches the
  pin; `/media` serves only listed keys; the browser's reader refuses other versions and counts misses; the setup's
  downloads, paths and commands; joining a table and full tables. Nothing in the tests reaches the drive or the
  network.

## 12. tech-core and VCW conventions

- `AGENTS.md` holds the standing rules and `CLAUDE.md` imports it (`@AGENTS.md`), as in VCW: this machine can't make
  symlinks. `.claude/settings.json` runs tech-core's prompt hook and denies reading live env files. `.cursorignore`.
- The PR template (Summary / Test plan / Config-env) once there is a remote. A README with stack, setup, artist setup,
  scripts, env and architecture.
- Standard script names (`validate:env`, `deps:check`, `deps:audit`, `check`, `doctor`) and a documented, unique dev
  port. tech-core's `new:game` has no script yet: a game is added with the `game-new` skill.
- A summary comment at the top of each file, named exports, no barrel files.
- `docs/` holds `ARCHITECTURE.md` (how and why), `TODO.md` (what is left) and `reports/`, as in VCW, and
  `DEVELOPMENT.md`: how AI agents develop games (the game scope, the changes that need the owner's yes, the loop and
  the hand-off), carried out by the skills in `.agents/skills/`. Those are in the open Agent Skills format so that any
  agent can use them; Claude Code reads them through stubs in `.claude/skills/`, since this machine can't make
  symlinks.
- **Guardrails:** tech-core's, plus this repository's own in `AGENTS.md` (the game scope, approvals, separate
  framework commits, and the commands only a person runs), carried out as in `docs/DEVELOPMENT.md`.

Deviations from tech-core:

| Deviation                                                                                             | Why                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Source assets in DVC in a Google Drive folder, not Perforce (infrastructure guide, stack baseline)    | Perforce licensing grows with the team; it is a second version-control system beside git, where DVC versions assets as pointer files committed with the code that uses them; DVC and rclone run from npm scripts and CI with nothing new to host. Accepted: command line only (no artist GUI), no exclusive locking (say in chat before editing a shared source file), Drive API quotas |
| `games/*` packages added to the single-process layout                                                 | One folder per game, as VCW's plugins are laid out                                                                                                                                                                                                                                                                                                                                      |
| The table API is served on the page's own origin by Fastify, with no Next API proxy                   | The single-process guide's shape                                                                                                                                                                                                                                                                                                                                                        |
| Vitest, not Jest, outside `services/`                                                                 | VCW's split: its SDK and game tests import Vitest, and copied files are never edited                                                                                                                                                                                                                                                                                                    |
| Several skins per game, which may swap a game's files (VCW: one interface-only skin per table plugin) | Owner's decision (2026-12-07): prototypes are shown in more than one look; proposed to VCW with the `panel` kind                                                                                                                                                                                                                                                                        |
| Routes registered explicitly, not with `@fastify/autoload`                                            | Four route files don't need it, and autoload's run-time imports are untried under Jest's CommonJS transform; revisit if routes multiply                                                                                                                                                                                                                                                 |
| Awilix without `@fastify/awilix`; Zod in the routes without `fastify-type-provider-zod`               | Neither is needed yet: the container is built per app (tests get their own), and the type provider pulls in Swagger for OpenAPI docs, which come later                                                                                                                                                                                                                                  |
| `.env` at the repository root, not `apps/web/.env`                                                    | One process and one set of settings for the service and the web app; the env-file deny rules cover the root                                                                                                                                                                                                                                                                             |
| Asset artist tooling on plain Node, outside the npm workspaces                                        | Artists run setup and the asset commands without `npm ci`; the scripts use built-in modules only                                                                                                                                                                                                                                                                                        |
| A copy of VCW's SDK, with additions                                                                   | game-demos has to build games before VCW defines every plugin kind; additions are proposed back                                                                                                                                                                                                                                                                                         |

## 13. live-roulette (first game)

Moved over from roulette-demo in phase 4, at `/live-roulette/`, with two tables: `live-roulette-1` in the default
green and gold, `live-roulette-2` in the `burgundy` skin. It keeps its own engine, separate from VCW's `roulette`; its
id, package and path don't collide with it. Its rules, payouts, RTP and the RTP's levers are in its document,
[games/live-roulette/GAME.md](../games/live-roulette/GAME.md).

| From roulette-demo                                           | Becomes                                                                                                                                                              |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browser engine (`engine.ts`)                                 | `rules/wheel.ts` (pockets, bet spots, payouts) and `rules/engine.ts`, pure and tested with Vitest; `server/def.ts`, the `GameDef`. The server's RNG draws the number |
| Single-player screen                                         | The panel in `web/` (`LiveRoulettePanel.tsx`) at fixed tables of six seats, each player playing their own rounds                                                     |
| Dealer and wheel clip choice (`dealerLibrary`, `shuffleBag`) | Stays in the browser (`web/stage/`), choosing clips for the server's result                                                                                          |
| Radix, `@fontsource`, lucide, oxlint/oxfmt                   | Plain elements, a few inline icons (`web/Icon.tsx`), Cinzel through `next/font`, ESLint/Prettier. No component library was needed                                    |
| Loose S3 files under `NEXT_PUBLIC_MEDIA_URL`                 | 74 asset keys in `assets/keys.ts`, delivered under `/live-roulette/<version>/`, video streamed through `assets.url()`                                                |
| Python/ffmpeg dealer clip tools in Docker                    | Their outputs, as generated sources in `generated.dvc`; the tools stay in roulette-demo until they move to `dvc.yaml` (`docs/TODO.md`)                               |
| Colours written in the components                            | 28 colour slots in the skins (section 15)                                                                                                                            |
| Amplify hosting                                              | The game-demos service                                                                                                                                               |

- **Each player's own rounds:** a table seats six, but nobody waits for anyone: each seated player bets and spins at
  their own pace (owner's choice, phase 4). The state keeps a round per player, and `view` sends each player only
  their own bets, spin and history, with the seat count.
- **One chip, one action:** VCW's `ActionRequest` carries only `type`, `seat`, `amount` and `spot` (Zod drops any other
  field), so a whole layout of bets can't go in one request. Each chip is a `bet` with a spot and an amount, debited
  through `chipsCommitted`; `unbet`, `undo` and `clear` hand chips back through `chipsPaid`; `rebet` puts the last
  round's bets back on an empty layout in one action. A round's stake is capped at 10,000.
- **Spin, then settle:** `spin` draws the number (`rng.int(37)`), moves the bets into the spin and opens the next round,
  but pays nothing yet. The panel plays the dealer and the wheel, then sends `settle` as the ball lands, and the balance
  changes then, not before. A spin nobody settles (a closed tab) is paid by `tick` after 30 s; a reload during a spin
  settles at once. `leave` is refused while a spin is unpaid, and hands back chips still on the layout. The table's
  `ref` names the round last paid (`live-roulette-1#<round>`).
- **Media:** the keys are the dealer manifest, 17 dealer clips in WebM and MP4, a close-up of the wheel for each
  pocket (`wheel/0.webm` to `wheel/36.webm`, WebM only) and two music tracks (`MUSIC`, preloaded). The panel reads
  the manifest with `bytes()`, picks WebM or MP4 by what the browser can play, and streams with `url()`. Sources:
  `assets/src/` (the raw dealer footage, the wheel close-ups and the music: 56 files, 189 MB) in `src.dvc`;
  `assets/generated/dealer/` (the processed clips and their manifest: 35 files, 27 MB) in `generated.dvc`. A test
  checks the keys against the dealer manifest where it has been pulled, and is skipped where it hasn't.
- **What has run:** `npm run check` (the engine, the `GameDef`, the geometry, the keys and the panel in jsdom), and both
  tables in the browser at 1440×900: the seat, chips on the filmed table, a winning and a losing spin with the dealer
  and the wheel close-up, the payout at the ball's landing, rebet, the board view, the keyboard shortcuts, leaving
  with chips down, and the burgundy skin; no console errors and no media misses. Not tried: a phone or touch screen,
  Safari, and two players at one table.
- **When the footage fails:** a spin whose dealer clip or close-up fails is still settled, and its result shown,
  and betting opens again. The keyboard shortcuts take keys pressed in the panel or on the bare page only, never in
  a field or on a control elsewhere. A refused seat shows its reason in the seat gate.

## 14. Risks

| Risk                                                                 | Mitigation                                                                                                                              |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| One process: a crash or restart resets every game and table          | The per-game enable list; errors isolated per game                                                                                      |
| The SDK copy drifts from VCW                                         | `sdk:diff`; additions in their own files; syncs in their own commits                                                                    |
| The `panel` kind isn't in VCW yet, and VCW may define it differently | Propose ours early, during phase 4                                                                                                      |
| Jest with ES modules is awkward to set up                            | Settled in phase 1: `@swc/jest` compiles to CommonJS (`import.meta.url` works; top-level `await` does not, so service modules avoid it) |
| SmartScreen or antivirus blocks downloaded tools in `.tools/`        | Setup reports it clearly; the README says what to do                                                                                    |
| No file locking for source assets                                    | The team rule: say in chat before editing a shared source file                                                                          |
| Drive API quotas on large syncs                                      | rclone's rate limit and DVC's job count, tuned in phase 3                                                                               |
| A broken game breaks the shared Next build                           | Each game type-checked and tested on its own                                                                                            |

## 15. Skins

A game can have several skins: looks a table or a deployment picks, such as a brand or a theme. A skin changes the
interface, its wording, the game's own colours, and any of its files it swaps. It never changes rules, layout or what the server sends.

| Level        | Set by                                                      | Applies                         |
| ------------ | ----------------------------------------------------------- | ------------------------------- |
| Site         | `apps/web` (light and dark)                                 | The hub, and the host's notices |
| Game default | The game's `default` skin                                   | Every table of the game         |
| Chosen skin  | The first of: `?skin=` (preview), the table, the deployment | One table's page                |

- **Nearer wins, by name:** a level overrides only the tokens, wording keys, colour slots and file swaps it names; the rest
  come from the level above. The order is fixed and tested: `?skin=`, then the table's `skin` in `meta.ts`, then the
  deployment's `GAME_SKINS` (`<slug>=<skin>,...`, server-only, read at request time), then the game's default, then
  the site.
- **What a skin holds** (`games/<slug>/skins/<id>.ts`, with `defineSkin`): an id and a name key; colour, type, shape
  and motion tokens; the brand mark; wording overrides of the game's own i18n keys; the game's own colours; and `files`,
  swaps of one asset key for another.
- **Game colours:** a game that draws its own pictures (live-roulette's printed layout, chips and wheel, in SVG) needs
  colours the interface tokens don't name. It declares colour slots (`colorSlots` in `skins/skins.ts`, lowercase words
  joined by `-`); its default skin gives each a `#rrggbb`, and other skins override them by slot, as with tokens. The
  host sets them on the panel's wrapper as `--game-<slot>`, beside the `--skin-*` tokens. Panels use them through
  `var(--game-<slot>)` or Tailwind's arbitrary values (`bg-(color:--game-ink)/80`) and mix alpha with `color-mix`,
  never a literal colour, so `seams:check` still finds no colours outside skins. The contract is written in
  `packages/shared/src/panel.ts`.
- **Files:** a panel asks for its files by key (`assets.file(FELT)`), and the game lists the keys loaded as a table
  opens (`preload`). A skin that wants another picture or sound swaps a key for another (`files`), and the host loads
  the swapped key in its place: hello's night skin swaps its felt this way. A swap is resolved with the skin, never
  as a fallback when a file fails to load: a missing asset is still a bug (section 8). Skins had art and sound slots
  until 2026-12-08; only hello's felt ever varied, so the slots were dropped for keys (owner's decision).
- **Applying it:** the panel host resolves the skin on the server and sets its tokens as CSS variables on the panel's
  wrapper, not on `:root`, so the hub keeps the site skin. Panels use tokens only (Tailwind's theme holds
  nothing else), so a panel is reskinned without knowing it. Wording reaches the panel through the `t()` it is given.
- **Checks:** a skin may name only known tokens, slots, colour slots and wording keys, and colours as `#rrggbb`; the
  default skin fills every slot and colour slot; text and
  accent pairs meet WCAG AA contrast (4.5:1); `?skin=` and `GAME_SKINS` accept only the game's own skin ids. Each is a
  test, and the service refuses to start on an unknown id in `GAME_SKINS`.
- **The server contract is untouched:** choosing a skin is web-side only; `TableSummary` and `TableResponse` stay
  VCW's.
- **VCW:** VCW's table skin is one per plugin and changes the interface only. Several skins per game, and art in a
  skin, go beyond it; they are proposed to VCW with the `panel` kind (phase 6).

## 16. sprint-royale (second game)

Moved over from slots-demo in phase 5, at `/sprint-royale/`: a sports-themed video slot (five reels, three rows, three
fixed paylines) with Wild, Scatter (Free Spins, with retriggers) and Bonus (the Sprint Finish pick), Lina and Hanea
beside the cabinet, and a mock chat. Two tables, `sprint-royale-1` and `sprint-royale-2`, of six machines each. The
game logic and the look are slots-demo's; what changed is where things run. Its rules, pay table, RTP (worked out
exactly in `rules/rtp.ts`) and the RTP's levers are in its document,
[games/sprint-royale/GAME.md](../games/sprint-royale/GAME.md).

| From slots-demo                                              | Becomes                                                                                                                               |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| Browser engine (`slot-engine.ts`, `bonus-engine.ts`, config) | `rules/slots.ts` (draws, wins, the bonus board) and `rules/engine.ts` (seats, spins, Free Spins, the bonus queue), with Vitest        |
| A controller that drew and paid in the browser               | `web/controller.ts`: sends intents, animates the spin the server drew, and sends `settle` when the reels land                         |
| Dollars and cents                                            | Whole chips, 1 chip = 1 cent: bets from 100, starting at 200, steps 100 to 10,000, and no decimal point anywhere                      |
| `next/image`, `next/font`, `useSearchParams`                 | Plain `<img>` from preloaded keys, fonts loaded with `FontFace` from asset keys, `window.location` (the game package imports no Next) |
| Files under `public/assets/sprint-royale/`                   | 200 asset keys (`assets/keys.ts`): 170 sprites and 16 sound cues (`assets/files.ts`, preloaded), the atlases and fonts read by key    |
| Colours in Tailwind classes and CSS                          | 103 colour slots in the default skin, used as `var(--game-<slot>)`; the stylesheet is scoped to the panel's root                      |
| English strings in the components                            | `t()`, with every string under `sprint-royale.*` in `i18n/en_US.ts`                                                                   |

- **The server deals:** `spin` takes the Total Bet (`chipsCommitted`) and draws the grid; a qualifying spin's Sprint
  Finish board is shuffled on the server too. Nothing is paid until the panel's reels land and it sends `settle` (`chipsPaid`). A spin nobody settles is
  paid by `tick` after 30 s, and a panel that opens on an unpaid spin settles it unseen. Free Spins cost nothing and
  run with the triggering bet locked. The Sprint Finish board stays on the server: `pick` (the flag's index as the
  `spot`) reveals one reward, already paid; `continue` closes a finished board. `leave` pays everything still owed
  (an unsettled spin, the Free Spins left, unpicked flags), so the service can always stand up an absent player.
- **No refund on unmount, no retry buttons:** slots-demo refunded a spin abandoned mid-air and had "Retry Bonus" and
  "Retry Free Spins" for a browser engine that could fail. With the server holding the spin, neither is needed. A
  step lost on the way is asked again by itself: a settle while the views still show its spin unpaid, and a Free
  Spin or the closing `continue` while Free Spins wait on nothing (`timing.retryMs`, 2 s).
- **The panel sits down by itself:** there is no seat screen; the panel takes the free seat as it opens, and says so
  when a table is full. A refused seat shows the reason, with "Take a machine" to ask again; refusals while seated
  show over the machine (`PanelProps.error`).
- **Audio is Ogg only:** the sound cues are slots-demo's `.ogg` files; its MP3 and WAV fallbacks are not keys, so a
  browser that can't decode Ogg (older Safari) plays no sound and the game goes on (`docs/TODO.md`).
- **Characters:** the sprite-sheet animation as in slots-demo (the sheets are sprites, their atlas JSON is read by
  key with `bytes()`); the expression preloads it used for a second static pose are dropped, being unused by its own
  playback.
- **Chat:** Trackside Chat is slots-demo's local mock, kept as a mock (owner's choice): nothing is sent anywhere, and
  its wording says so. A real chat would replace `web/chat/mock.ts` with a transport.
- **Development previews:** `?state=<id>` (and the DEV button) shows each overlay, and `?chat=<scenario>` each chat
  state, in development builds only; they change what is drawn, never the table.
- **Settings:** the Settings button does nothing, as in slots-demo.
- **Sources:** `assets/src/` (slots-demo's public files: 200 files, 47 MB) in `src.dvc`, pushed to the drive (section
  9). `woff` was added to the asset types for the chat's Open Sans.
- **What has run:** `npm run check` (the slot maths, the engine, the keys, the panel in jsdom, and the panel's
  controller against the real engine through a paid spin, a whole Free Spins feature and a Sprint Finish), and the
  browser at 1024×768 on a desktop. In development: the table, a paid spin and its settle, five autoplay spins in
  Turbo with the balance matching the host's, each overlay through the preview, the Paytable and Game Information,
  Autoplay, the chat with its fonts, and sound ready; no console errors and no media misses. In a production build
  (`npm run build`, `npm start`): the same styles, no DEV button, `?state=` and `?chat=` ignored, and a live Sprint
  Finish from autoplay (three picks, the balance matching the host's, Continue back to the base game). Not tried: a
  live Free Spins round in the browser (the controller test plays one), a phone, Safari, and a second player at the
  table.
