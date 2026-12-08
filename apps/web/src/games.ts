// The games this deployment serves, for server components: the catalog
// filtered by GAMES_ENABLED (and, in a production build, without dev-only
// games), with the site's wording and every game's.
import { games as catalog } from "@game-demos/catalog";
import type { GameEntry } from "@game-demos/shared/game";
import { deploymentSkins, enabledGames } from "@game-demos/shared/settings";
import { env } from "@/env";
import { en_US } from "@/i18n/en_US";
import { translator, type Translate } from "@/i18n/t";

export const enabled = (): GameEntry[] =>
  enabledGames(catalog, env.GAMES_ENABLED, {
    production: process.env.NODE_ENV === "production",
  });

export const skinSettings = (): Record<string, string> =>
  deploymentSkins(catalog, env.GAME_SKINS);

/** The enabled game with this slug, or undefined. */
export const enabledGame = (slug: string): GameEntry | undefined =>
  enabled().find((g) => g.meta.slug === slug);

/** t() over the site's wording and every enabled game's (hub titles). */
export function siteT(): Translate {
  const dictionary: Record<string, string> = { ...en_US };
  for (const game of enabled()) Object.assign(dictionary, game.dictionary);
  return translator(dictionary);
}
