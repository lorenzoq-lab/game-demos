// Bato Bato Pick's skins (the rock-paper-scissors game): the design's look on
// every table. Its own colours are those of the night sky, the glass, the
// stone, steel and gold of the frames, the embers and the molten button, the
// outcome badges, the chips, the hearts and the avatars, all drawn in CSS.
import type { GameSkins } from "@game-demos/shared/skin";
import { defaultSkin } from "./default";

export const rockPaperScissorsSkins: GameSkins = {
  default: defaultSkin,
  others: [],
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
  ],
};
