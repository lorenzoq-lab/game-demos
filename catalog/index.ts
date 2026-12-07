// The catalog: every game game-demos has, in one list. The service and the web
// app take their games from here (filtered by GAMES_ENABLED), so this file and
// the per-game route folders in apps/web are the only framework-side places
// that name games. Server-safe: no images or React.
import { helloPlugin } from "@casino/game-hello";
import { helloAssets } from "@casino/game-hello/assets";
import { en_US as helloWording } from "@casino/game-hello/i18n";
import { helloMeta } from "@casino/game-hello/meta";
import { helloSkins } from "@casino/game-hello/skins";
import type { GameEntry } from "@game-demos/shared/game";

export const games: readonly GameEntry[] = [
  {
    plugin: helloPlugin,
    meta: helloMeta,
    skins: helloSkins,
    dictionary: helloWording,
    assets: helloAssets,
  },
];
