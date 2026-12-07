// live-roulette's skins and the slots they fill: the background music (two
// tracks, played back to back), and the game's own colours, used by the panel
// as var(--game-<slot>). No art slots: the art is the filmed dealer.
import type { GameSkins } from "@game-demos/shared/skin";
import { burgundySkin } from "./burgundy";
import { defaultSkin } from "./default";

export const liveRouletteSkins: GameSkins = {
  default: defaultSkin,
  others: [burgundySkin],
  artSlots: [],
  soundSlots: ["music-1", "music-2"],
  colorSlots: [
    // The casino trim, the board's felt and the overlays' backing.
    "ink",
    "felt",
    "felt-light",
    "felt-deep",
    "gold",
    "gold-bright",
    "gold-deep",
    "ivory",
    "crimson",
    "crimson-deep",
    // Pockets on the board and in the results, and chips by value.
    "pocket-red",
    "pocket-black",
    "pocket-green",
    "chip-red",
    "chip-black",
    "chip-green",
    "chip-blue",
    "chip-purple",
    // The layout drawn on the filmed table, to match the footage.
    "print-line",
    "print-red",
    "print-black",
    "print-green",
    "print-number",
    "print-text",
    "table-felt",
    "table-felt-mid",
    "table-felt-deep",
    // Shadows and scrims.
    "shade",
  ],
};
