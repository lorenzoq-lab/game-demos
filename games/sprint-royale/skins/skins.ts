// sprint-royale's skins and the slots they fill: the art (every sprite the
// panel draws), the sounds (slots-demo's audio cues) and the game's own
// colours, used by the panel as var(--game-<slot>). The default skin fills
// every slot, so the slot lists are read from it.
import type { GameSkins } from "@game-demos/shared/skin";
import { defaultSkin } from "./default";

export const sprintRoyaleSkins: GameSkins = {
  default: defaultSkin,
  others: [],
  artSlots: Object.keys(defaultSkin.art ?? {}),
  soundSlots: Object.keys(defaultSkin.sounds ?? {}),
  colorSlots: Object.keys(defaultSkin.colors ?? {}),
};
