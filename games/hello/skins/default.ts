// hello's default skin: a felt-green table look. It sets every colour, so the
// game looks the same in the site's light and dark modes.
import { defineSkin } from "@game-demos/shared/skin";

export const defaultSkin = defineSkin({
  id: "default",
  nameKey: "hello.skin.default",
  tokens: {
    bg: "#0f3d2e",
    surface: "#14503c",
    "surface-raised": "#1b6249",
    text: "#f4f1e8",
    "text-muted": "#c9d6cc",
    accent: "#e8c35a",
    "accent-text": "#1f1a08",
    border: "#2e7a5d",
    danger: "#ffb4a8",
    success: "#9be3a8",
    "radius-md": "0.75rem",
  },
  art: { felt: "art/felt-default.svg" },
});
