# game-demos: to do

Written on 2026-12-07. How the project is built and why is in [ARCHITECTURE.md](ARCHITECTURE.md). Finished items are
removed as work is done.

## Phases

1. **Repository setup:** done. Work happens on `main` for now.
2. **Skeleton and skins:** done. The Docker image builds and runs (healthy, stops cleanly on SIGTERM); it is 776 MB,
   with room to slim it when there is a deployment.
3. **Assets:** built. Verified: `assets:build` and `assets:report`, `/media` (brotli, gzip, ranges, only listed
   keys) in dev and in a production build, the skins' felt art on both hello tables, Cache Storage reads on a second
   visit, and `npm run check`. Setup has run on one Windows machine (sign-in, account, team folder, `dvc init`), and
   live-roulette's sources are on the drive (ARCHITECTURE.md, section 9, "What has run"). The upload tooling is shelved until
   there is a bucket (ARCHITECTURE.md, section 8). Left for a person, in this order:
   - Share `tools/assets.drive.json` (secret, not in git) with each developer outside git, and share the Drive folder
     with the developers and artists as editors.
   - Note here whether rclone asked anything during the sign-in, and whether setup had to open the folder's link.
   - `npm run assets:pull -- live-roulette` on another machine, once the `.dvc` files are committed: the first pull of
     real sources (a round trip with a throwaway file already worked).
   - A manager of the Drive folder trashes the sync check's leftovers: `files/md5/af/f343bbe0cef591c25f85b3ef3d11c1`
     and `files/md5/81/62c82327c18a29de61ea10af8c940f.dir`, then the empty `files/` folders (nothing refers to them).
   - Hash-lock DVC's Python dependencies: generate a requirements file with hashes (`uv pip compile --generate-hashes`)
     and have setup install from it; today DVC is pinned by version only.
   - When there is a bucket: restore the upload tooling from git history (ARCHITECTURE.md, section 8), set `S3_*` in
     `.env`, have its manager make the prefix readable and set CORS, then upload hello as the first real upload.
   - A missing key in the browser was proven by a unit test of the reader, not in the browser itself.
   - Not tried: the Docker image since `dist` and the asset folders left its build context, and a container with
     `dist/media` mounted at `/app/dist/media`; a non-default `NEXT_PUBLIC_MEDIA_URL` (Next bakes it into the build,
     the service reads it at start, so build and run must use the same value).
4. **live-roulette:** moved over ([ARCHITECTURE.md](ARCHITECTURE.md), section 13): two tables, each player's own
   rounds, the dealer footage streamed from sources in DVC. Verified by `npm run check` and in the browser on a
   desktop. Left:
   - Move roulette-demo's dealer clip tools (the Python/ffmpeg analysis and processing, and its dealer-clips skill)
     into `games/live-roulette/dvc.yaml`, so the processed clips and their manifest are built from `src/` instead of
     kept as generated sources.
   - `npm run assets:build` with no slug builds every game and stops at the first missing key, so a clone without
     live-roulette's sources pulled can build only `hello`. CI will need to pull them (read-only) before building.
   - Try it on a phone and with touch, in Safari (the wheel close-ups are WebM only), and with two players at a table.
   - A `settle` lost on the way leaves the spin unpaid until a reload (or `tick`'s timeout) and the next spin refused:
     ask again while the views still show it unpaid, as sprint-royale does (section 16 of ARCHITECTURE.md).
   - Propose the `panel` kind and the game colour slots to VCW (phase 6).
5. **Further games:** one PR each, following an intake checklist: stack, rules, `GameDef`, panel, metadata, tables,
   asset keys, tests. **sprint-royale** (from slots-demo) is moved over ([ARCHITECTURE.md](ARCHITECTURE.md), section
   16), verified by `npm run check` and in the browser on a desktop, in development and in a production build. Left:
   - Play a live Free Spins round in the browser (the controller test and the preview cover it; a live Sprint Finish
     has run), and try a phone, Safari and two players at one table.
   - Add MP3 copies of the sound cues for browsers without Ogg (slots-demo had them; they would be new keys and a
     second source per cue, which the skin's sounds don't express yet).
   - Its RTP is far below a casino slot's ([GAME.md](../games/sprint-royale/GAME.md), section 5): slots-demo's
     temporary demo maths, ported as they are. The owner decides the target RTP; section 6 of the same document prices
     each lever.
   - Trackside Chat is a mock: a real one needs a chat backend, which is a VCW question.
   - `npm run assets:pull -- sprint-royale` on another machine, once `src.dvc` is committed.
6. **Integration into VCW:** per game, once VCW's plugin kinds and asset step A3 are ready. Agree the asset key
   namespace; submit the SDK additions (the panel props and kind) and propose several skins per game, which may swap
   a game's files, against VCW's one interface-only table skin.
7. **Later (deferred):** choose the cost group, then infrastructure and deployment: Terraform, the CDN and its CORS,
   SSM, the Bitbucket deploy pipeline, tags, the hostname.

## Agent process

[DEVELOPMENT.md](DEVELOPMENT.md) is written, with its skills in `.agents/skills/`. Left:

- Claude Code found each skill through the `.claude/skills/` stubs in the session that wrote them. Try them in one agent
  of another make (Codex or Cursor, which are reported to read `.agents/skills/`) and note here whether it found them.
  Cursor may list each skill twice, as it is reported to read `.claude/skills/` too.
- Guardrails proposed, not built (each needs the owner's yes):
  - An ESLint rule requiring a reason on every disable (a plugin: a new dependency), and Playwright screenshots of each
    game's preview states (a new dependency).
  - A Claude Code hook refusing edits outside a scope file: stronger, but Claude-only, and it blocks every edit if it
    breaks.
  - Once there is a remote: required reviewers on the framework paths, and a "Scope" section in the PR template.
- `guards:check` doesn't see: `prettier-ignore` comments, a directive inside a JSX comment (`{/* … */}`) without a
  reason, a focused test reached through `.each(…).only`, and whether the comment above a suppression is really its
  reason (any comment counts). `game-review` reads for them.

## Deferred and open

- Which games follow sprint-royale.
- Fonts per skin: skins pick among the fonts the site loads (`next/font`); a skin's own font files come with assets.
- Skin previews: `?skin=` works on any table page; a picker in the page, if wanted, is not built.
- Extra shared APIs (leaderboards, analytics): when a game needs them.
- Cost group, hostname and `Client` tag: with the infrastructure work.
- Git remote: none yet. The branch rule (`main` for now) is revisited when a remote is added.
- **Security advisories in the pinned runtime versions** (`npm audit --omit=dev`, 2026-12-07): `next` 16.2.6 has a
  critical one (SSRF in rewrites) and others, fixed after 16.4.4; `fastify` 5.6.2 has nine high ones (validation
  bypasses, a DoS), fixed after 5.12.4; Next's bundled `postcss` and `sharp` have high ones. The pins are tech-core's
  and VCW's: left for tech-core to upgrade, with VCW moving at the same time (owner's decision, 2026-12-07). Needed
  before any deployment.
- `npm run deps:audit` fails on those, and on moderate advisories in test tooling: `@vitest/mocker` in Vitest 4.1.7 (the
  tech-core pin) and `glob`/`minimatch` under Jest 30.5.2. To raise with tech-core rather than bump here.
- npm 12 blocks install scripts not listed in `allowScripts` (`@swc/core`, `@parcel/watcher`). Nothing breaks without
  them today: the SWC binary comes from its platform package.
