// Elements Duel's skins (the rock-paper-scissors game): the design's look on
// every table. Its own colours are the avatars', the hearts', the gold
// lettering and its ink, and those of the frames, buttons, chips and sky
// that the panel draws in CSS.
import type { GameSkins } from "@game-demos/shared/skin";
import { defaultSkin } from "./default";

export const rockPaperScissorsSkins: GameSkins = {
  default: defaultSkin,
  others: [],
  colorSlots: [
    "avatar",
    "heart",
    "gold",
    "ink",
    "shine",
    "sky-top",
    "sky-mid",
    "sky-glow",
    "sky-low",
    "sky-bottom",
    "panel",
    "panel-hi",
    "row",
    "rim-light",
    "rim",
    "rim-low",
    "rim-deep",
    "fire",
    "fire-deep",
    "water",
    "water-deep",
    "grass",
    "grass-deep",
    "tie",
    "tie-deep",
    "magenta",
    "magenta-deep",
    "coal",
  ],
};
