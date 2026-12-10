// rock-paper-scissors's default skin: the prototype's dark slate and blue look,
// with its yellow avatars. It sets every colour, so the game looks the same in
// the site's light and dark modes.
import { defineSkin } from "@game-demos/shared/skin";

export const defaultSkin = defineSkin({
  id: "default",
  nameKey: "rock-paper-scissors.skin.default",
  tokens: {
    bg: "#0f1115",
    surface: "#1a1d24",
    "surface-raised": "#242833",
    text: "#e8eaf0",
    "text-muted": "#9aa0ad",
    accent: "#5b8cff",
    "accent-text": "#0f1115",
    border: "#2c313c",
    danger: "#ff5b6b",
    success: "#3ecf8e",
    "radius-md": "0.5rem",
  },
  colors: { avatar: "#f2c94c", heart: "#ff5b6b" },
});
