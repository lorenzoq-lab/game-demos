// npm run assets:upload -- <slug>: uploads one game's pinned version (from
// dist/media, built by npm run assets:build) to the media bucket, under
// <S3_PREFIX>/<slug>/<version>/. A person runs it, never an agent: it
// publishes. It writes only under that folder, the manifest last, and never
// creates a bucket or changes its policy or CORS (the bucket is shared; whoever
// manages it makes the prefix readable). Unchanged files are copied from the
// previous version inside the bucket. Settings come from .env (see
// .env.example); their values are never printed. Run with tsx.
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import nextEnv from "@next/env";
import { manifestProblem, type Manifest } from "../packages/shared/src/assets";
import { fileSha256, readLock, readManifest, sha256 } from "./lib/assets.ts";
import { gamesWithAssets } from "./lib/games.ts";
import { root, say } from "./lib/run.ts";
import { s3Store } from "./lib/s3-store.ts";
import {
  cleanPrefix,
  plan,
  previousRelease,
  run,
  UploadError,
  versionFolder,
} from "./lib/upload.ts";

nextEnv.loadEnvConfig(root, false);

function fail(message: string): never {
  say(`assets:upload: ${message}`);
  process.exit(1);
}

const slug = process.argv.slice(2).find((a) => !a.startsWith("-"));
if (!slug) fail("name the game: npm run assets:upload -- <slug>");

try {
  const [game] = gamesWithAssets(slug);
  if (!game) fail(`${slug} has no assets`);
  const lock =
    readLock(game.lockFile) ??
    fail(`games/${slug}/assets.lock.json is missing: run npm run assets:build`);
  const dir = join(game.outDir, lock.version);
  const manifest: Manifest =
    readManifest(dir) ??
    fail(
      `${lock.version} is not built in dist/media: run npm run assets:build -- ${slug}`
    );
  const problem = manifestProblem(manifest, slug, lock);
  if (problem)
    fail(
      `dist/media/${slug}/${lock.version}/manifest.json can't be uploaded: ${problem}`
    );
  // The files are what the manifest says, so the bucket gets what was built.
  for (const [key, entry] of Object.entries(manifest.files)) {
    if ((await fileSha256(join(dir, key))) !== entry.sha256) {
      fail(
        `${key} has changed since it was built: run npm run assets:build -- ${slug}`
      );
    }
    if (
      entry.encoding === "br" &&
      statSync(join(dir, `${key}.br`), { throwIfNoEntry: false })?.size !==
        entry.encodedLength
    ) {
      fail(
        `${key}.br is missing or not the size the manifest says: run npm run assets:build -- ${slug}`
      );
    }
  }

  const bucket =
    process.env.S3_BUCKET || fail("set S3_BUCKET in .env (see .env.example)");
  const prefix = cleanPrefix(process.env.S3_PREFIX);
  const store = s3Store({
    bucket,
    region: process.env.S3_REGION || "us-east-1",
    endpoint: process.env.S3_ENDPOINT || undefined,
    accessKeyId: process.env.S3_ACCESS_KEY || undefined,
    secretAccessKey: process.env.S3_SECRET_KEY || undefined,
  });

  const folder = versionFolder(prefix, slug, lock.version);
  const gameFolder = `${prefix}/${slug}/`;
  const previous = await previousRelease(store, gameFolder, lock.version);

  say(
    `${slug} ${lock.version} to the media bucket under ${folder}${previous ? ` (previous: ${previous.version})` : ""}`
  );
  const steps = await plan({
    store,
    folder,
    manifest,
    manifestSha256: sha256(readFileSync(join(dir, "manifest.json"))),
    previous,
  });
  const done = await run(
    store,
    steps,
    folder,
    (key, body) => readFileSync(join(dir, body === "br" ? `${key}.br` : key)),
    say
  );
  say(
    `Done: ${done.put} uploaded, ${done.copied} copied, ${done.kept} already there.`
  );
} catch (err) {
  if (err instanceof UploadError) fail(err.message);
  fail(err instanceof Error ? `${err.name}: ${err.message}` : String(err));
}
