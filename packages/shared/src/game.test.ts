// The catalog's checks, GAMES_ENABLED and GAME_SKINS, and the hub's order.
import { describe, expect, it } from "vitest";
import { catalogProblems, type GameEntry } from "./game";
import { hubGames } from "./hub";
import { deploymentSkins, enabledGames } from "./settings";
import { siteLight } from "./site";
import { fakeGame } from "./test-games";

describe("catalogProblems", () => {
  it("passes good games", () => {
    expect(
      catalogProblems([fakeGame("dice"), fakeGame("cards")], siteLight)
    ).toEqual([]);
  });

  it("finds bad slugs, table ids, skins, keys and duplicates", () => {
    const problems = catalogProblems(
      [
        fakeGame("api"),
        fakeGame("dice", {
          tables: [{ id: "cards-1" }, { id: "dice-2", skin: "gone" }],
        }),
        fakeGame("cards"),
        fakeGame("cards"),
        fakeGame("slots", { titleKey: "slots.missing" }),
      ],
      siteLight
    ).join("\n");
    expect(problems).toMatch(/api: reserved path/);
    expect(problems).toMatch(/cards-1: table ids start with their game's slug/);
    expect(problems).toMatch(/dice-2: unknown skin gone/);
    expect(problems).toMatch(/cards: two games have this slug/);
    expect(problems).toMatch(/cards-1: two games list this table/);
    expect(problems).toMatch(/slots.missing is not in the game's dictionary/);
  });

  it("wants the preload list and the skins' swaps among the asset keys", () => {
    const game = fakeGame(
      "dice",
      {},
      {
        others: [
          {
            id: "alt",
            nameKey: "dice.skin.alt",
            files: { "felt.svg": "felt-gone.svg" },
          },
        ],
      }
    );
    const lock = {
      format: 1,
      version: "20261208-000000-abcdef012345",
      keysHash: "x",
    };
    const problems = catalogProblems(
      [
        {
          ...game,
          assets: {
            keys: ["felt.svg"],
            lock,
            preload: ["felt.svg", "die.svg"],
          },
        },
      ],
      siteLight
    ).join("\n");
    expect(problems).toMatch(
      /preload: die.svg is not one of the game's asset keys/
    );
    expect(problems).toMatch(
      /skin alt: files swaps felt.svg for felt-gone.svg; felt-gone.svg is not/
    );
    expect(problems).not.toMatch(/felt.svg is not/);
  });
});

describe("enabledGames", () => {
  const games = [fakeGame("dice"), fakeGame("cards")];
  const dev = { production: false };
  const prod = { production: true };
  const slugs = (list: readonly GameEntry[]) => list.map((g) => g.meta.slug);
  it("reads *, none and lists", () => {
    expect(slugs(enabledGames(games, "*", dev))).toEqual(["dice", "cards"]);
    expect(enabledGames(games, "none", dev)).toEqual([]);
    expect(slugs(enabledGames(games, " cards ", dev))).toEqual(["cards"]);
  });
  it("refuses unknown games", () => {
    expect(() => enabledGames(games, "dice,poker", dev)).toThrow(
      /unknown games: poker/
    );
  });
  it("runs dev-only games in development only", () => {
    const withDevOnly = [
      fakeGame("dice"),
      { ...fakeGame("cards"), devOnly: true },
    ];
    expect(slugs(enabledGames(withDevOnly, "*", dev))).toEqual([
      "dice",
      "cards",
    ]);
    expect(slugs(enabledGames(withDevOnly, "cards", dev))).toEqual(["cards"]);
    expect(slugs(enabledGames(withDevOnly, "*", prod))).toEqual(["dice"]);
    expect(slugs(enabledGames(withDevOnly, "dice", prod))).toEqual(["dice"]);
    expect(() => enabledGames(withDevOnly, "dice,cards", prod)).toThrow(
      /run only in development: cards/
    );
  });
});

describe("deploymentSkins", () => {
  const games = [fakeGame("dice")];
  it("reads slug=skin pairs", () => {
    expect(deploymentSkins(games, "")).toEqual({});
    expect(deploymentSkins(games, "dice=alt")).toEqual({ dice: "alt" });
  });
  it("refuses unknown games and skins, and bad pairs", () => {
    expect(() => deploymentSkins(games, "poker=alt")).toThrow(
      /unknown game poker/
    );
    expect(() => deploymentSkins(games, "dice=gone")).toThrow(
      /has no skin gone/
    );
    expect(() => deploymentSkins(games, "dice")).toThrow(/not <slug>=<skin>/);
  });
});

describe("hubGames", () => {
  it("lists listed games by order, then title", () => {
    const games = [
      fakeGame("zeta", { order: 1 }),
      fakeGame("beta", { order: 5 }),
      fakeGame("alpha", { order: 5 }),
      fakeGame("hidden", { order: 0, listed: false }),
    ];
    const titles = (g: (typeof games)[number]) => g.meta.slug;
    expect(hubGames(games, titles).map((g) => g.meta.slug)).toEqual([
      "zeta",
      "alpha",
      "beta",
    ]);
  });
});
