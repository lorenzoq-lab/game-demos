// What a game is to game-demos: its plugin (what moves to VCW) and its
// staging-only metadata, skins and wording; and the checks run on them at
// start-up and in tests.
import type { TablePlugin } from "@casino/sdk";
import {
  ASSET_FORMAT,
  keyProblem,
  keysSource,
  VERSION_PATTERN,
  type GameAssets,
} from "./assets";
import { slugProblem, tableIdProblem } from "./paths";
import { skinIds, skinProblems, type GameSkins } from "./skin";
import type { Tokens } from "./tokens";

export interface GameTable {
  id: string;
  /** The skin this table uses unless the page previews another. */
  skin?: string;
}

/** Staging-only metadata: the hub card and the fixed tables. */
export interface GameMeta {
  slug: string;
  titleKey: string;
  summaryKey: string;
  /** Hub badge: one player per table, or several. */
  mode: "single" | "multi";
  /** Shown on the hub. */
  listed: boolean;
  /** Hub order, lowest first; ties by title. */
  order: number;
  tables: readonly GameTable[];
}

export const defineGameMeta = (meta: GameMeta): GameMeta => meta;

/** A game as the catalog lists it. */
export interface GameEntry {
  plugin: TablePlugin;
  meta: GameMeta;
  skins: GameSkins;
  /** The game's own wording, in en_US: keys start with `<slug>.`. */
  dictionary: Readonly<Record<string, string>>;
  /** The game's delivery assets, if it has any. */
  assets?: GameAssets;
}

/** Everything wrong with one game's definition. */
export function gameProblems(game: GameEntry, site: Tokens): string[] {
  const { meta, plugin } = game;
  const slug = meta.slug;
  const problems: string[] = [];
  const slugIssue = slugProblem(slug);
  if (slugIssue) problems.push(slugIssue);
  if (plugin.id !== slug)
    problems.push(`${slug}: plugin id ${plugin.id} differs from the slug`);
  const keys = new Set(Object.keys(game.dictionary));
  for (const key of keys) {
    if (!key.startsWith(`${slug}.`))
      problems.push(`${slug}: wording key ${key} is outside ${slug}.`);
  }
  for (const key of [meta.titleKey, meta.summaryKey]) {
    if (!keys.has(key))
      problems.push(`${slug}: ${key} is not in the game's dictionary`);
  }
  if (meta.tables.length === 0) problems.push(`${slug}: no tables`);
  const ids = skinIds(game.skins);
  const seen = new Set<string>();
  for (const table of meta.tables) {
    const issue = tableIdProblem(slug, table.id);
    if (issue) problems.push(issue);
    if (seen.has(table.id)) problems.push(`${table.id}: listed twice`);
    seen.add(table.id);
    if (table.skin && !ids.includes(table.skin)) {
      problems.push(`${table.id}: unknown skin ${table.skin}`);
    }
  }
  problems.push(
    ...skinProblems(game.skins, keys, site).map((p) => `${slug}: ${p}`)
  );
  problems.push(...assetProblems(game).map((p) => `${slug}: ${p}`));
  return problems;
}

/**
 * Problems with a game's asset keys and pin: bad or repeated keys, and skin
 * art or sounds naming keys the game doesn't list. (The pin's keysHash needs
 * a hash function: see pinProblem.)
 */
function assetProblems(game: GameEntry): string[] {
  const problems: string[] = [];
  const keys = new Set<string>();
  for (const key of game.assets?.keys ?? []) {
    const issue = keyProblem(key);
    if (issue) problems.push(issue);
    if (keys.has(key)) problems.push(`${key}: listed twice in the asset keys`);
    keys.add(key);
  }
  const lock = game.assets?.lock;
  if (lock) {
    if (lock.format !== ASSET_FORMAT)
      problems.push(
        `assets.lock.json: format ${lock.format}, not ${ASSET_FORMAT}`
      );
    if (!VERSION_PATTERN.test(lock.version))
      problems.push(`assets.lock.json: ${lock.version} is not a version`);
  }
  for (const key of game.assets?.preload ?? []) {
    if (!keys.has(key))
      problems.push(`preload: ${key} is not one of the game's asset keys`);
  }
  for (const skin of [game.skins.default, ...game.skins.others]) {
    for (const [key, swap] of Object.entries(skin.files ?? {})) {
      for (const one of [key, swap])
        if (!keys.has(one))
          problems.push(
            `skin ${skin.id}: files swaps ${key} for ${swap}; ${one} is not one of the game's asset keys`
          );
    }
    for (const [what, map] of [
      ["art slot", skin.art],
      ["sound cue", skin.sounds],
    ] as const) {
      for (const [name, key] of Object.entries(map ?? {})) {
        if (!keys.has(key))
          problems.push(
            `skin ${skin.id}: ${what} ${name} is ${key}, not one of the game's asset keys`
          );
      }
    }
  }
  return problems;
}

/**
 * Why a game's pin doesn't match its keys, or null. `sha256` is hex SHA-256
 * (Node's crypto on the server and in tests).
 */
export function pinProblem(
  assets: GameAssets,
  sha256: (text: string) => string
): string | null {
  const expected = sha256(keysSource(assets.keys)).slice(0, 12);
  return assets.lock.keysHash === expected
    ? null
    : `assets.lock.json was built for other keys (keysHash ${assets.lock.keysHash}, keys.ts gives ${expected}): run npm run assets:build`;
}

/** Everything wrong with the catalog as a whole (each game, and duplicates). */
export function catalogProblems(
  games: readonly GameEntry[],
  site: Tokens
): string[] {
  const problems: string[] = [];
  const slugs = new Set<string>();
  const tables = new Set<string>();
  for (const game of games) {
    if (slugs.has(game.meta.slug))
      problems.push(`${game.meta.slug}: two games have this slug`);
    slugs.add(game.meta.slug);
    for (const t of game.meta.tables) {
      if (tables.has(t.id)) problems.push(`${t.id}: two games list this table`);
      tables.add(t.id);
    }
    problems.push(...gameProblems(game, site));
  }
  return problems;
}
