// The game's files read by key rather than by art slot: the characters'
// atlases (JSON beside their sheets) and the chat's fonts.
import type { PanelAssets } from "@casino/sdk-additions/panel";
import { PRESENTATION_IDS } from "../rules/slots";
import { atlasKey, type Atlases, type SpriteAtlas } from "./characters/atlas";
import { characterIds } from "./config";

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

const added = new Set<string>();

/**
 * Adds the chat's fonts to the document once each. Until one loads (or if it
 * can't), the chat uses the browser's sans-serif.
 */
export async function loadChatFonts(assets: PanelAssets): Promise<void> {
  if (typeof FontFace === "undefined") return;
  await Promise.all(
    chatFonts.map(async ({ key, family, descriptors }) => {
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
