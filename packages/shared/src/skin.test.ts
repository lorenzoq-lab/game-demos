// Choosing, resolving and checking skins.
import { describe, expect, it } from "vitest";
import { siteDark, siteLight } from "./site";
import { chooseSkin, colorsToCss, resolveSkin, skinProblems } from "./skin";
import { fakeGame } from "./test-games";

const game = fakeGame("dice");
const keys = new Set(Object.keys(game.dictionary));

describe("chooseSkin", () => {
  it("takes the preview, then the table, then the deployment, then the default", () => {
    const pick = (c: Parameters<typeof chooseSkin>[1]) =>
      chooseSkin(game.skins, c).id;
    expect(
      pick({ preview: "alt", table: "default", deployment: "default" })
    ).toBe("alt");
    expect(pick({ table: "alt", deployment: "default" })).toBe("alt");
    expect(pick({ deployment: "alt" })).toBe("alt");
    expect(pick({})).toBe("default");
  });

  it("skips unknown ids", () => {
    expect(chooseSkin(game.skins, { preview: "nope", table: "alt" }).id).toBe(
      "alt"
    );
    expect(chooseSkin(game.skins, { preview: "nope" }).id).toBe("default");
  });
});

describe("resolveSkin", () => {
  it("overrides by name: site, then the game's default, then the chosen skin", () => {
    const alt = game.skins.others[0]!;
    const skin = resolveSkin(siteLight, game.skins, alt);
    expect(skin.tokens.accent).toBe("#00ccff");
    expect(skin.tokens.bg).toBe("#101010");
    expect(skin.tokens["radius-md"]).toBe(siteLight["radius-md"]);
  });

  it("swaps files by key, the chosen skin's over the default's", () => {
    const swapping = fakeGame(
      "dice",
      {},
      {
        default: {
          ...game.skins.default,
          files: { "felt.svg": "felt-day.svg", "die.svg": "die-day.svg" },
        },
        others: [
          {
            id: "alt",
            nameKey: "dice.skin.alt",
            files: { "felt.svg": "felt-night.svg" },
          },
        ],
      }
    );
    const skin = resolveSkin(
      siteLight,
      swapping.skins,
      swapping.skins.others[0]!
    );
    expect(skin.files).toEqual({
      "felt.svg": "felt-night.svg",
      "die.svg": "die-day.svg",
    });
  });

  it("overrides game colours by slot, and sets each as --game-<slot>", () => {
    const coloured = fakeGame(
      "dice",
      {},
      {
        colorSlots: ["pip", "rim"],
        others: [
          { id: "alt", nameKey: "dice.skin.alt", colors: { rim: "#00ff00" } },
        ],
      }
    );
    coloured.skins.default.colors = { pip: "#ffffff", rim: "#ff0000" };
    const skin = resolveSkin(
      siteLight,
      coloured.skins,
      coloured.skins.others[0]!
    );
    expect(skin.colors).toEqual({ pip: "#ffffff", rim: "#00ff00" });
    expect(colorsToCss(skin.colors)).toEqual({
      "--game-pip": "#ffffff",
      "--game-rim": "#00ff00",
    });
    expect(skinProblems(coloured.skins, keys, siteLight)).toEqual([]);
  });
});

describe("skinProblems", () => {
  it("passes a good game", () => {
    expect(skinProblems(game.skins, keys, siteLight)).toEqual([]);
    expect(skinProblems(game.skins, keys, siteDark)).toEqual([]);
  });

  it("finds unknown tokens, keys and slots, and bad colours", () => {
    const bad = fakeGame(
      "dice",
      {},
      {
        others: [
          {
            id: "bad",
            nameKey: "dice.nope",
            tokens: { accent: "teal", ["glow" as "bg"]: "#ffffff" },
            wording: { "dice.missing": "x" },
            colors: { glow: "#ffffff" },
          },
        ],
      }
    );
    const problems = skinProblems(bad.skins, keys, siteLight).join("\n");
    expect(problems).toMatch(/name key dice.nope/);
    expect(problems).toMatch(/unknown token glow/);
    expect(problems).toMatch(/accent must be #rrggbb/);
    expect(problems).toMatch(/unknown wording key dice.missing/);
    expect(problems).toMatch(/unknown colour slot glow/);
  });

  it("wants game colours as #rrggbb in slots with plain names", () => {
    const bad = fakeGame(
      "dice",
      {},
      {
        colorSlots: ["pip", "Bad_Slot"],
        others: [
          { id: "alt", nameKey: "dice.skin.alt", colors: { pip: "white" } },
        ],
      }
    );
    bad.skins.default.colors = { pip: "#ffffff", Bad_Slot: "#000000" };
    const problems = skinProblems(bad.skins, keys, siteLight).join("\n");
    expect(problems).toMatch(/colour slot pip must be #rrggbb, not white/);
    expect(problems).toMatch(/colour slot Bad_Slot: use lowercase words/);
  });

  it("wants the default skin to fill every colour slot and colour token", () => {
    const gaps = fakeGame("dice", {}, { colorSlots: ["pip"] });
    gaps.skins.default.tokens = {
      ...gaps.skins.default.tokens,
      border: undefined,
    };
    const problems = skinProblems(gaps.skins, keys, siteLight).join("\n");
    expect(problems).toMatch(/colour slot pip is empty/);
    expect(problems).toMatch(/colour token border is not set/);
  });

  it("refuses unreadable text", () => {
    const low = fakeGame(
      "dice",
      {},
      {
        others: [
          { id: "low", nameKey: "dice.skin.alt", tokens: { text: "#202020" } },
        ],
      }
    );
    expect(skinProblems(low.skins, keys, siteLight).join("\n")).toMatch(
      /skin low: text on bg is .* under 4.5:1/
    );
  });
});
