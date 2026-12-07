// Token helpers and the contrast formula.
import { describe, expect, it } from "vitest";
import { contrast, cssVar, isHexColor, tokensToCss } from "./tokens";

describe("tokens", () => {
  it("names CSS variables", () => {
    expect(cssVar("surface-raised")).toBe("--skin-surface-raised");
    expect(tokensToCss({ bg: "#000000", "radius-sm": "2px" })).toEqual({
      "--skin-bg": "#000000",
      "--skin-radius-sm": "2px",
    });
  });

  it("computes WCAG contrast", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#777777", "#777777")).toBeCloseTo(1, 5);
    expect(contrast("#767676", "#ffffff")).toBeGreaterThanOrEqual(4.5);
  });

  it("accepts only #rrggbb colours", () => {
    expect(isHexColor("#a1b2c3")).toBe(true);
    expect(isHexColor("#abc")).toBe(false);
    expect(isHexColor("red")).toBe(false);
  });
});
