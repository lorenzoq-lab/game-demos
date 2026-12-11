// npm run media:public -- [<slug>,<slug>…]: puts the pinned version of each
// named game's built assets (dist/media/<slug>/<version>, from
// npm run assets:build) in the web app's public folder
// (apps/web/public/media/<slug>/<version>), so a host that runs only Next.js
// serves them at /media, the default media URL (the Vercel prototype,
// docs/ARCHITECTURE.md, "A Vercel prototype"). Only the named games: every
// other game's folder there is removed. The slugs default to GAMES_ENABLED.
// Commit the folder: the host builds from git and can't reach the asset
// sources' drive.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { readLock } from "./lib/assets.ts";
import { gamesWithAssets } from "./lib/games.ts";
import { root, say } from "./lib/run.ts";

const PUBLIC_MEDIA = join(root, "apps", "web", "public", "media");

const wanted = (process.argv[2] ?? process.env.GAMES_ENABLED ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
if (wanted.length === 0 || wanted.includes("*")) {
  say("media:public: name the games, e.g. npm run media:public -- <slug>");
  process.exit(1);
}

const games = gamesWithAssets().filter((g) => wanted.includes(g.slug));
const unknown = wanted.filter((slug) => !games.some((g) => g.slug === slug));
if (unknown.length > 0) {
  say(`media:public: no game with assets named ${unknown.join(", ")}`);
  process.exit(1);
}

mkdirSync(PUBLIC_MEDIA, { recursive: true });
for (const entry of readdirSync(PUBLIC_MEDIA)) {
  if (!wanted.includes(entry))
    rmSync(join(PUBLIC_MEDIA, entry), { recursive: true });
}

let failed = false;
for (const game of games) {
  const version = readLock(game.lockFile)?.version;
  const from = version ? join(game.outDir, version) : null;
  if (!from || !existsSync(from)) {
    say(
      `media:public: ${game.slug}: its pinned version isn't built here (npm run assets:build -- ${game.slug})`
    );
    failed = true;
    continue;
  }
  const to = join(PUBLIC_MEDIA, game.slug);
  rmSync(to, { recursive: true, force: true });
  cpSync(from, join(to, version!), { recursive: true });
  say(
    `media:public: ${game.slug} ${version} -> apps/web/public/media/${game.slug}/${version}`
  );
}
process.exit(failed ? 1 : 0);
