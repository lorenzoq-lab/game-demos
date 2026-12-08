// Server helpers for the game pages (app/[slug]): the game if it is enabled (else
// 404), and everything a table's page needs, its skin resolved on the server.
import { notFound } from "next/navigation";
import type { GameEntry } from "@game-demos/shared/game";
import { siteLight } from "@game-demos/shared/site";
import { chooseSkin, colorsToCss, resolveSkin } from "@game-demos/shared/skin";
import { tokensToCss } from "@game-demos/shared/tokens";
import { env } from "@/env";
import { enabledGame, skinSettings } from "@/games";
import { en_US } from "@/i18n/en_US";
import type { HostedTable } from "./TableHost";

export function gameOr404(slug: string): GameEntry {
  const game = enabledGame(slug);
  if (!game) notFound();
  return game;
}

/** For /<slug>: the game's id and its tables, for JoinFirstTable. */
export function lobbyPage(slug: string): {
  slug: string;
  game: string;
  tableIds: string[];
} {
  const game = gameOr404(slug);
  return {
    slug,
    game: game.plugin.id,
    tableIds: game.meta.tables.map((t) => t.id),
  };
}

/**
 * For /<slug>/t/<tableId>: the skin is the first of ?skin= (if the game has
 * it), the table's, the deployment's (GAME_SKINS), then the default.
 */
export function tablePage(
  slug: string,
  tableId: string,
  preview: string | string[] | undefined
): HostedTable {
  const game = gameOr404(slug);
  const table = game.meta.tables.find((t) => t.id === tableId);
  if (!table) notFound();
  const chosen = chooseSkin(game.skins, {
    preview: typeof preview === "string" ? preview : null,
    table: table.skin,
    deployment: skinSettings()[slug],
  });
  // Colours come from the game's skins; the site's light tokens fill the rest.
  const skin = resolveSkin(siteLight, game.skins, chosen);
  const host = Object.fromEntries(
    Object.entries(en_US).filter(([key]) => key.startsWith("site.host."))
  );
  return {
    tableId,
    skinId: skin.id,
    // The tokens, then the game's own colours (--game-<slot>).
    skinStyle: { ...tokensToCss(skin.tokens), ...colorsToCss(skin.colors) },
    dictionary: { ...host, ...game.dictionary, ...skin.wording },
    media: game.assets
      ? {
          base: env.NEXT_PUBLIC_MEDIA_URL,
          slug,
          lock: game.assets.lock,
          art: skin.art,
          sounds: skin.sounds,
          preload: game.assets.preload ?? [],
          files: skin.files,
        }
      : null,
  };
}
