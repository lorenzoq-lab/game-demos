// The site skin as CSS: its light tokens on :root, and its dark ones when the
// system prefers dark. Rendered once in the root layout.
import { siteDark, siteLight } from "@game-demos/shared/site";
import { tokensToCss } from "@game-demos/shared/tokens";

const declarations = (tokens: Record<string, string>): string =>
  Object.entries(tokens)
    .map(([name, value]) => `${name}:${value};`)
    .join("");

export const siteCss =
  `:root{color-scheme:light dark;${declarations(tokensToCss(siteLight))}}` +
  `@media (prefers-color-scheme: dark){:root{${declarations(tokensToCss(siteDark))}}}`;
