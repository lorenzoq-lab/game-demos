// npm run assets:report [-- <slug>]: what each game's pin says and whether this
// checkout has it built: keys, sizes raw and stored (brotli), the biggest
// files, and whether keys.ts still matches the pin. Reads only; passes unless
// a pin is missing or stale. Run with tsx.
import { join } from "node:path";
import { keysHash, readLock, readManifest } from "./lib/assets.ts";
import { gamesWithAssets, loadKeys } from "./lib/games.ts";
import { say } from "./lib/run.ts";

const slug = process.argv.slice(2).find((a) => !a.startsWith("-"));
const kb = (n: number): string => `${(n / 1024).toFixed(1)} KB`;
let failed = false;

const games = gamesWithAssets(slug);
if (games.length === 0) say("assets:report: no game has asset keys");
for (const game of games) {
  const keys = await loadKeys(game);
  const lock = readLock(game.lockFile);
  say(`${game.slug}: ${keys.length} keys`);
  if (!lock) {
    say("  no pin (assets.lock.json): run npm run assets:build");
    failed = true;
    continue;
  }
  const stale = lock.keysHash !== keysHash(keys);
  say(
    `  pins ${lock.version}${stale ? ": stale, keys.ts changed since; run npm run assets:build" : ""}`
  );
  if (stale) failed = true;
  const dir = join(game.outDir, lock.version);
  const manifest = readManifest(dir);
  if (!manifest) {
    say(
      "  not built here (dist/media): run npm run assets:build to serve it locally"
    );
    continue;
  }
  const files = Object.entries(manifest.files);
  const raw = files.reduce((n, [, f]) => n + f.length, 0);
  const stored = files.reduce(
    (n, [, f]) => n + (f.encodedLength ?? f.length),
    0
  );
  say(`  built: ${files.length} files, ${kb(raw)} raw, ${kb(stored)} stored`);
  for (const [key, f] of files
    .sort(([, a], [, b]) => b.length - a.length)
    .slice(0, 5)) {
    say(
      `    ${key}  ${kb(f.length)}${f.encodedLength !== undefined ? ` (${kb(f.encodedLength)} br)` : ""}`
    );
  }
}
process.exit(failed ? 1 : 0);
