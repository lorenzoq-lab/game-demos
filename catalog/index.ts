// The catalog: every game game-demos has, in one list. The service and the web
// app take their games from here (filtered by GAMES_ENABLED), so the catalog's
// files (this one, cards.ts and panels.ts) are the only framework-side places
// that name games. Server-safe: no images or React.
import { helloPlugin } from "@casino/game-hello";
import { helloAssets } from "@casino/game-hello/assets";
import { en_US as helloWording } from "@casino/game-hello/i18n";
import { helloMeta } from "@casino/game-hello/meta";
import { helloSkins } from "@casino/game-hello/skins";
import { liveRoulettePlugin } from "@casino/game-live-roulette";
import { liveRouletteAssets } from "@casino/game-live-roulette/assets";
import { en_US as liveRouletteWording } from "@casino/game-live-roulette/i18n";
import { liveRouletteMeta } from "@casino/game-live-roulette/meta";
import { liveRouletteSkins } from "@casino/game-live-roulette/skins";
import { sprintRoyalePlugin } from "@casino/game-sprint-royale";
import { sprintRoyaleAssets } from "@casino/game-sprint-royale/assets";
import { en_US as sprintRoyaleWording } from "@casino/game-sprint-royale/i18n";
import { sprintRoyaleMeta } from "@casino/game-sprint-royale/meta";
import { sprintRoyaleSkins } from "@casino/game-sprint-royale/skins";
import { rockPaperScissorsPlugin } from "@casino/game-rock-paper-scissors";
import { rockPaperScissorsAssets } from "@casino/game-rock-paper-scissors/assets";
import { en_US as rockPaperScissorsWording } from "@casino/game-rock-paper-scissors/i18n";
import { rockPaperScissorsMeta } from "@casino/game-rock-paper-scissors/meta";
import { rockPaperScissorsSkins } from "@casino/game-rock-paper-scissors/skins";
import type { GameEntry } from "@game-demos/shared/game";

export const games: readonly GameEntry[] = [
  {
    plugin: helloPlugin,
    meta: helloMeta,
    skins: helloSkins,
    dictionary: helloWording,
    assets: helloAssets,
    // The framework's sample game: development only.
    devOnly: true,
  },
  {
    plugin: liveRoulettePlugin,
    meta: liveRouletteMeta,
    skins: liveRouletteSkins,
    dictionary: liveRouletteWording,
    assets: liveRouletteAssets,
  },
  {
    plugin: sprintRoyalePlugin,
    meta: sprintRoyaleMeta,
    skins: sprintRoyaleSkins,
    dictionary: sprintRoyaleWording,
    assets: sprintRoyaleAssets,
  },
  {
    plugin: rockPaperScissorsPlugin,
    meta: rockPaperScissorsMeta,
    skins: rockPaperScissorsSkins,
    dictionary: rockPaperScissorsWording,
    assets: rockPaperScissorsAssets,
  },
];
