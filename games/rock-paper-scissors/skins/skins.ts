// Bato Bato Pick's skins (the rock-paper-scissors game): the design's look on
// every table. Its own colours are those of the night sky, the glass, the
// stone, steel and gold of the frames, the embers and the molten button, the
// outcome badges, the chips, the hearts and the avatars, all drawn in CSS.
// Deep Waters (deep-waters.ts) takes the duel under the sea, Nightmares &
// Hexes (nightmares-hexes.ts) under a blood moon, Visayan Terrors
// (visayan-terrors.ts) in the jungle, Visayan Pantheon (visayan-pantheon.ts)
// among the gods.
import type { GameSkins } from "@game-demos/shared/skin";
import { tierGlowSlots } from "./glows";
import { deepWatersSkin } from "./deep-waters";
import { defaultSkin } from "./default";
import { nightmaresHexesSkin } from "./nightmares-hexes";
import { visayanPantheonSkin } from "./visayan-pantheon";
import { visayanTerrorsSkin } from "./visayan-terrors";

export const rockPaperScissorsSkins: GameSkins = {
  default: defaultSkin,
  others: [
    deepWatersSkin,
    nightmaresHexesSkin,
    visayanTerrorsSkin,
    visayanPantheonSkin,
  ],
  colorSlots: [
    "avatar",
    "heart",
    "ink",
    "shine",
    "night-top",
    "night-mid",
    "night-cloud",
    "night-low",
    "night-ground",
    "moon",
    "glass",
    "glass-hi",
    "stone",
    "stone-hi",
    "steel-light",
    "steel",
    "steel-low",
    "steel-deep",
    "gold-light",
    "gold",
    "gold-low",
    "gold-deep",
    "bronze",
    "ember",
    "ember-hot",
    "ember-deep",
    "molten",
    "molten-deep",
    "timer",
    "timer-hot",
    "timer-shine",
    "win",
    "win-deep",
    "lose",
    "lose-deep",
    "tie",
    "tie-deep",
    "jade",
    "jade-deep",
    "forest",
    "forest-deep",
    "water",
    "water-deep",
    "hex",
    "hex-deep",
    "visayan",
    "visayan-deep",
    "pantheon",
    "pantheon-deep",
    ...Object.keys(tierGlowSlots()),
  ],
};
