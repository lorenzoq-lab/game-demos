// rock-paper-scissors's skins: the default and a night look. Its own colours
// are the avatars' and the hearts'.
import type { GameSkins } from "@game-demos/shared/skin";
import { defaultSkin } from "./default";
import { nightSkin } from "./night";

export const rockPaperScissorsSkins: GameSkins = {
  default: defaultSkin,
  others: [nightSkin],
  colorSlots: ["avatar", "heart"],
};
