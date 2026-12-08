// Parsing of the deployment's game settings, shared by the service and the
// web app: GAMES_ENABLED (which games run) and GAME_SKINS (each game's skin).
import { skinIds } from "./skin";
import type { GameEntry } from "./game";

/**
 * The games GAMES_ENABLED turns on: `*` for all, `none` for none, or a
 * comma-separated list of slugs. In production, dev-only games are left out of
 * `*`. Throws on a slug the catalog doesn't have, and in production on a
 * dev-only one.
 */
export function enabledGames(
  games: readonly GameEntry[],
  setting: string,
  run: { production: boolean }
): GameEntry[] {
  const value = setting.trim();
  if (value === "*") return games.filter((g) => !(run.production && g.devOnly));
  if (value === "none") return [];
  const wanted = value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const unknown = wanted.filter(
    (slug) => !games.some((g) => g.meta.slug === slug)
  );
  if (unknown.length > 0) {
    throw new Error(`GAMES_ENABLED names unknown games: ${unknown.join(", ")}`);
  }
  const devOnly = run.production
    ? wanted.filter((slug) =>
        games.some((g) => g.meta.slug === slug && g.devOnly)
      )
    : [];
  if (devOnly.length > 0) {
    throw new Error(
      `GAMES_ENABLED names games that run only in development: ${devOnly.join(", ")}`
    );
  }
  return games.filter((g) => wanted.includes(g.meta.slug));
}

/**
 * GAME_SKINS: `<slug>=<skin>,...`, the skin each game's tables use when the
 * table names none. Throws on an unknown game or skin.
 */
export function deploymentSkins(
  games: readonly GameEntry[],
  setting: string
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const pair of setting
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)) {
    const [slug, skin, extra] = pair.split("=").map((s) => s.trim());
    if (!slug || !skin || extra !== undefined) {
      throw new Error(`GAME_SKINS: "${pair}" is not <slug>=<skin>`);
    }
    const game = games.find((g) => g.meta.slug === slug);
    if (!game) throw new Error(`GAME_SKINS: unknown game ${slug}`);
    if (!skinIds(game.skins).includes(skin)) {
      throw new Error(`GAME_SKINS: ${slug} has no skin ${skin}`);
    }
    out[slug] = skin;
  }
  return out;
}
