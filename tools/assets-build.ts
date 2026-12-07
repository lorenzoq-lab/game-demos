// npm run assets:build [-- <slug>]: builds each game's asset keys (or one
// game's) from games/<slug>/assets/{build,generated,src} into
// dist/media/<slug>/<version>/ with its manifest, and moves the game's pin
// (games/<slug>/assets.lock.json) to that version: commit the pin with the
// code. Stops on a missing key without writing anything. Building the same
// files again keeps the version. Run with tsx.
import { writeFileSync } from "node:fs";
import { relative } from "node:path";
import { AssetError, buildAssets, readLock } from "./lib/assets.ts";
import { gamesWithAssets, loadKeys } from "./lib/games.ts";
import { root, say } from "./lib/run.ts";

const slug = process.argv.slice(2).find((a) => !a.startsWith("-"));
const kb = (n: number): string => `${(n / 1024).toFixed(1)} KB`;

try {
  const games = gamesWithAssets(slug);
  if (games.length === 0) say("assets:build: no game has asset keys");
  for (const game of games) {
    const started = performance.now();
    const keys = await loadKeys(game);
    const pinned = readLock(game.lockFile);
    const result = await buildAssets({
      game: game.slug,
      keys,
      assetsDir: game.assetsDir,
      outDir: game.outDir,
      known: pinned ? [pinned.version] : [],
    });
    writeFileSync(game.lockFile, `${JSON.stringify(result.lock, null, 2)}\n`);
    const files = Object.values(result.manifest.files);
    const raw = files.reduce((n, f) => n + f.length, 0);
    const stored = files.reduce((n, f) => n + (f.encodedLength ?? f.length), 0);
    const out = relative(root, `${game.outDir}/${result.version}`).replaceAll(
      "\\",
      "/"
    );
    say(
      `${game.slug}: ${files.length} files, ${kb(raw)} (${kb(stored)} stored): ${out}`
    );
    say(
      result.written
        ? `  built in ${((performance.now() - started) / 1000).toFixed(1)} s`
        : "  unchanged: this version was already built"
    );
    if (
      pinned?.version !== result.lock.version ||
      pinned.keysHash !== result.lock.keysHash
    ) {
      say(
        `  games/${game.slug}/assets.lock.json now pins ${result.version}: commit it with the code.`
      );
    }
  }
} catch (err) {
  if (!(err instanceof AssetError)) throw err;
  say(
    `${err.message}\n\nNothing was built. Pull the sources (npm run assets:pull -- <slug>) or fix keys.ts.`
  );
  process.exit(1);
}
