// hello's skins and the art and sound slots skins can fill: the table's felt.
// No sounds: hello has none (sound cues are covered by the shared tests).
import type { GameSkins } from "@game-demos/shared/skin";
import { defaultSkin } from "./default";
import { nightSkin } from "./night";

export const helloSkins: GameSkins = {
  default: defaultSkin,
  others: [nightSkin],
  artSlots: ["felt"],
  soundSlots: [],
  colorSlots: [],
};
