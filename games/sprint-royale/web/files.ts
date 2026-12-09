// The game's files read on demand rather than preloaded: the characters'
// atlases (JSON beside their sheets), the fonts, and the heavy win effects
// (the symbol bursts' animated PNGs and the videos), fetched when shown.
import type { PanelAssets } from "@game-demos/shared/panel";
import { PRESENTATION_IDS } from "../rules/slots";
import { atlasKey, type Atlases, type SpriteAtlas } from "./characters/atlas";
import { characterIds } from "./config";
import type { SymbolId } from "../rules/symbols";

export const atlasKeys: readonly string[] = characterIds.flatMap((character) =>
  PRESENTATION_IDS.map((state) => atlasKey(character, state))
);

/** Every atlas that loads; one that can't leaves its character still. */
export async function loadAtlases(assets: PanelAssets): Promise<Atlases> {
  const decoder = new TextDecoder();
  const entries = await Promise.all(
    atlasKeys.map(async (key) => {
      try {
        const atlas = JSON.parse(
          decoder.decode(await assets.bytes(key))
        ) as SpriteAtlas;
        return [[key, atlas] as const];
      } catch {
        return [];
      }
    })
  );
  return Object.fromEntries(entries.flat());
}

/** The chat's two families: Open Sans for its text, Nimbus for its title. */
export const chatFonts = [
  {
    key: "ui/chat/fonts/opensans-regular.woff",
    family: "Sprint Royale Chat Body",
    descriptors: { weight: "400", style: "normal" },
  },
  {
    key: "ui/chat/fonts/opensans-semibold.woff",
    family: "Sprint Royale Chat Body",
    descriptors: { weight: "600", style: "normal" },
  },
  {
    key: "ui/chat/fonts/opensans-bold.woff2",
    family: "Sprint Royale Chat Body",
    descriptors: { weight: "700", style: "normal" },
  },
  {
    key: "ui/chat/fonts/nimbussansnarrow-boldoblique.woff2",
    family: "Sprint Royale Chat Heading",
    descriptors: { weight: "700", style: "italic" },
  },
] as const;

/** The payline wins' amounts: Barlow Black Italic. */
export const payoutFonts = [
  {
    key: "effects/three-reel-win/barlow-blackitalic.woff2",
    family: "Sprint Payout Barlow",
    descriptors: { weight: "900", style: "italic" },
  },
] as const;

const added = new Set<string>();

/**
 * Adds the chat's and the payouts' fonts to the document once each. Until one
 * loads (or if it can't), the text uses the fallback in sprint-royale.css.
 */
export async function loadChatFonts(assets: PanelAssets): Promise<void> {
  if (typeof FontFace === "undefined") return;
  await Promise.all(
    [...chatFonts, ...payoutFonts].map(async ({ key, family, descriptors }) => {
      if (added.has(key)) return;
      added.add(key);
      try {
        const face = new FontFace(family, await assets.bytes(key), {
          ...descriptors,
          display: "swap",
        });
        document.fonts.add(await face.load());
      } catch {
        added.delete(key);
      }
    })
  );
}

/** Each symbol's burst: 512 square, 60 frames at 30 fps, played once. */
export const symbolBurstKeys: Readonly<Record<SymbolId, string>> = {
  trophy: "effects/burst/apng/symbol_trophy_burst_animated.png",
  stopwatch: "effects/burst/apng/symbol_stopwatch_burst_animated.png",
  medal: "effects/burst/apng/symbol_gold_medal_burst_animated.png",
  shoes: "effects/burst/apng/symbol_running_shoes_burst_animated.png",
  bottle: "effects/burst/apng/symbol_water_bottle_burst_animated.png",
  bib: "effects/burst/apng/symbol_running_bib_burst_animated.png",
  cap: "effects/burst/apng/symbol_running_cap_burst_animated.png",
  "energy-drink": "effects/burst/apng/symbol_energy_drink_burst_animated.png",
  wild: "effects/burst/apng/symbol_wild_burst_animated.png",
  scatter: "effects/burst/apng/symbol_scatter_burst_animated.png",
  bonus: "effects/burst/apng/symbol_bonus_burst_animated.png",
};

/** The cabinet's win overlays: transparent VP9 over the cabinet's canvas. */
export const cabinetOverlayKeys = {
  winning: "effects/cabinet/webm/cabinet_win_overlay.webm",
  "big-win": "effects/cabinet/webm/cabinet_big_win_overlay.webm",
} as const;

/** The Big Win coin shower, in the sizes it was made for. */
export const coinShowerVideos = [
  { width: 1920, height: 1080 },
  { width: 1600, height: 900 },
  { width: 1440, height: 900 },
] as const;

export const coinShowerKey = (video: (typeof coinShowerVideos)[number]) =>
  `effects/big-win/big_win_coin_shower_${video.width}x${video.height}.webm`;

/** The coin shower closest to the viewport's shape and size. */
export function coinShowerFor(width: number, height: number): string {
  const score = (v: (typeof coinShowerVideos)[number]) =>
    4 * Math.abs(Math.log(width / height / (v.width / v.height))) +
    Math.abs(Math.log(width / v.width)) +
    Math.abs(Math.log(height / v.height));
  const match = coinShowerVideos.reduce((best, v) =>
    score(v) < score(best) ? v : best
  );
  return coinShowerKey(match);
}

/** Every key the effects read on demand, for the keys test. */
export const effectKeys: readonly string[] = [
  ...Object.values(symbolBurstKeys),
  ...Object.values(cabinetOverlayKeys),
  ...coinShowerVideos.map(coinShowerKey),
];
