# game-demos: to do

Written on 2026-12-07. How the project is built and why is in [ARCHITECTURE.md](ARCHITECTURE.md). Finished items are
removed as work is done.

## Phases

1. **Repository setup:** done, except the first commit. Work happens on `main` for now.
2. **Skeleton and skins:** done. The Docker image builds and runs (healthy, stops cleanly on SIGTERM); it is 776 MB,
   with room to slim it when there is a deployment.
3. **Assets:** built. Verified: `assets:build` and `assets:report`, `/media` (brotli, gzip, ranges, only listed
   keys) in dev and in a production build, the skins' felt art on both hello tables, Cache Storage reads on a second
   visit, and `npm run check`. Written and unit-tested but never run: `assets:upload` (no bucket yet), and
   `bootstrap.ps1`, `npm run setup` and the `assets:pull/status/add/push` wrappers (no shared drive yet; agents don't
   run them). Left for a person, in this order:
   - Create the Workspace shared drive and the Google Cloud OAuth client (Internal, Desktop app); put the drive's ID in
     `tools/assets.drive.json` and share the client ID and secret with the team.
   - Run `tools/bootstrap.ps1` (or `npm run setup`) on one machine: the first real run of the setup, the sign-in
     (`rclone config reconnect` may ask questions setup doesn't answer), `dvc init` and the WebDAV round trip. Commit
     `.dvc/` and `.dvcignore`, then fix what it finds.
   - Hash-lock DVC's Python dependencies: generate a requirements file with hashes (`uv pip compile --generate-hashes`)
     and have setup install from it; today DVC is pinned by version only.
   - When there is a bucket: set `S3_*` in `.env`, have its manager make the prefix readable and set CORS, then run
     `npm run assets:upload -- hello` as the first real upload.
   - A missing key in the browser was proven by a unit test of the reader, not in the browser itself.
   - Not tried: the Docker image since `dist` and the asset folders left its build context, and a container with
     `dist/media` mounted at `/app/dist/media`; a non-default `NEXT_PUBLIC_MEDIA_URL` (Next bakes it into the build,
     the service reads it at start, so build and run must use the same value).
4. **live-roulette:** its sources go into DVC (`assets:add`), its clips use `assets.url()` to stream. Moved over as in [ARCHITECTURE.md](ARCHITECTURE.md), section 13. It shapes the `panel` kind,
   which is then proposed to VCW.
5. **Further games:** one PR each, chosen after live-roulette is in, following an intake checklist: stack, rules,
   `GameDef`, panel, metadata, tables, asset keys, tests.
6. **Integration into VCW:** per game, once VCW's plugin kinds and asset step A3 are ready. Agree the asset key
   namespace; submit the SDK additions (the panel props and kind) and propose several skins per game, with art and
   sound, against VCW's one interface-only table skin.
7. **Later (deferred):** choose the cost group, then infrastructure and deployment: Terraform, the CDN and its CORS,
   SSM, the Bitbucket deploy pipeline, tags, the hostname.

## Deferred and open

- Which games follow live-roulette: decided after phase 4.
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
