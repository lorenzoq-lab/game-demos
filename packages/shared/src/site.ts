// The site skin: the tokens of the hub and the shell, in light and dark. A
// game's skins override them on the game's own pages (skin.ts).
import type { Tokens } from "./tokens";

const shared = {
  "font-body": "var(--font-sans)",
  "font-display": "var(--font-sans)",
  "radius-sm": "0.375rem",
  "radius-md": "0.625rem",
  "radius-lg": "1rem",
  "duration-fast": "120ms",
  "duration-slow": "320ms",
} as const;

export const siteLight: Tokens = {
  ...shared,
  bg: "#f7f6f2",
  surface: "#ffffff",
  "surface-raised": "#efede6",
  text: "#1c1b18",
  "text-muted": "#5c5a52",
  accent: "#7a4a12",
  "accent-text": "#ffffff",
  border: "#d9d5c9",
  danger: "#b3261e",
  success: "#2e6b34",
};

export const siteDark: Tokens = {
  ...shared,
  bg: "#141311",
  surface: "#1e1d1a",
  "surface-raised": "#2a2925",
  text: "#f2f0ea",
  "text-muted": "#b5b1a5",
  accent: "#e0a85a",
  "accent-text": "#1c1305",
  border: "#3a3833",
  danger: "#ff8a80",
  success: "#8fd19a",
};
