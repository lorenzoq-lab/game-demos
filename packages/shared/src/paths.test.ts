// Slug and table-id rules.
import { describe, expect, it } from "vitest";
import { slugProblem, tableIdProblem } from "./paths";

describe("slugProblem", () => {
  it("accepts lowercase-kebab slugs", () => {
    expect(slugProblem("live-roulette")).toBeNull();
    expect(slugProblem("dice2")).toBeNull();
  });

  it("refuses reserved and malformed slugs", () => {
    for (const slug of [
      "api",
      "world",
      "media",
      "_next",
      "_x",
      "Live",
      "a--b",
      "-a",
      "a-",
      "2d",
    ]) {
      expect(slugProblem(slug)).not.toBeNull();
    }
  });
});

describe("tableIdProblem", () => {
  it("wants the game's slug first", () => {
    expect(tableIdProblem("dice", "dice-1")).toBeNull();
    expect(tableIdProblem("dice", "dicey-1")).not.toBeNull();
    expect(tableIdProblem("dice", "other-1")).not.toBeNull();
    expect(tableIdProblem("dice", "dice-A")).not.toBeNull();
  });
});
