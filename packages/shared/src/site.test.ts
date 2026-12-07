// The site skin is readable in light and dark: every text pair meets AA.
import { describe, expect, it } from "vitest";
import { siteDark, siteLight } from "./site";
import { CONTRAST_PAIRS, contrast, MIN_CONTRAST } from "./tokens";

describe("site skin", () => {
  for (const [mode, tokens] of [
    ["light", siteLight],
    ["dark", siteDark],
  ] as const) {
    it(`meets ${MIN_CONTRAST}:1 in ${mode}`, () => {
      const low = CONTRAST_PAIRS.filter(
        ([fg, bg]) => contrast(tokens[fg], tokens[bg]) < MIN_CONTRAST
      ).map(
        ([fg, bg]) =>
          `${fg} on ${bg}: ${contrast(tokens[fg], tokens[bg]).toFixed(2)}`
      );
      expect(low).toEqual([]);
    });
  }
});
