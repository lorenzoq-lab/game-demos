// sprint-royale's skins and the colour slots they fill: the game's own
// colours, used by the panel as var(--game-<slot>). The default skin fills
// every slot, so the slot list is read from it.
import type { GameSkins } from "@game-demos/shared/skin";
import { defaultSkin } from "./default";

export const sprintRoyaleSkins: GameSkins = {
  default: defaultSkin,
  others: [],
  artSlots: [],
  soundSlots: [],
  colorSlots: Object.keys(defaultSkin.colors ?? {}),
};
