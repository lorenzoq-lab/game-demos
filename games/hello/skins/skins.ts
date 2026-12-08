// hello's skins. The night skin swaps the felt (a file) for its own.
import type { GameSkins } from "@game-demos/shared/skin";
import { defaultSkin } from "./default";
import { nightSkin } from "./night";

export const helloSkins: GameSkins = {
  default: defaultSkin,
  others: [nightSkin],
  artSlots: [],
  soundSlots: [],
  colorSlots: [],
};
