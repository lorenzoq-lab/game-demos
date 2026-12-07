// The games found on disk (games/<slug>/), for tools that don't load the
// catalog: their folders, asset keys and pins.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { root } from "./run.ts";

export interface GameFolder {
  slug: string;
  dir: string;
  assetsDir: string;
  keysFile: string;
  lockFile: string;
  /** Where its versions are built: dist/media/<slug>. */
  outDir: string;
}

export const MEDIA_DIR = join(root, "dist", "media");

export function gameFolders(): GameFolder[] {
  const games = join(root, "games");
  return readdirSync(games, { withFileTypes: true })
    .filter(
      (e) => e.isDirectory() && existsSync(join(games, e.name, "package.json"))
    )
    .map((e) => ({
      slug: e.name,
      dir: join(games, e.name),
      assetsDir: join(games, e.name, "assets"),
      keysFile: join(games, e.name, "assets", "keys.ts"),
      lockFile: join(games, e.name, "assets.lock.json"),
      outDir: join(MEDIA_DIR, e.name),
    }));
}

/** The games with asset keys, or just `slug` (which must be one). */
export function gamesWithAssets(slug?: string): GameFolder[] {
  const all = gameFolders().filter((g) => existsSync(g.keysFile));
  if (!slug) return all;
  const game = all.find((g) => g.slug === slug);
  if (!game) {
    throw new Error(
      `${slug}: no such game with assets (games/${slug}/assets/keys.ts)`
    );
  }
  return [game];
}

/** A game's asset keys: the one string-array export of its keys.ts. */
export async function loadKeys(game: GameFolder): Promise<readonly string[]> {
  const mod = (await import(pathToFileURL(game.keysFile).href)) as Record<
    string,
    unknown
  >;
  const lists = Object.values(mod).filter(
    (v): v is string[] =>
      Array.isArray(v) && v.every((k) => typeof k === "string")
  );
  if (lists.length !== 1)
    throw new Error(`${game.keysFile}: export one list of asset keys`);
  return lists[0]!;
}
