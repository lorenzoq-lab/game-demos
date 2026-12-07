// The wheel, the layout's bets and their payouts.
import { describe, expect, it } from "vitest";
import {
  PAYS,
  pocketColor,
  POCKETS,
  RED_NUMBERS,
  settle,
  SPOT_BY_ID,
  SPOTS,
  WHEEL_ORDER,
} from "./wheel";

const count = (kind: string): number =>
  SPOTS.filter((s) => s.kind === kind).length;

describe("live-roulette wheel", () => {
  it("has 37 pockets, each number once, 18 red", () => {
    expect(POCKETS).toBe(37);
    expect([...WHEEL_ORDER].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 37 }, (_, i) => i)
    );
    expect(RED_NUMBERS.size).toBe(18);
    expect(pocketColor(0)).toBe("green");
    expect(pocketColor(1)).toBe("red");
    expect(pocketColor(2)).toBe("black");
  });

  it("offers every European bet once", () => {
    expect(count("straight")).toBe(37);
    // 33 across, 24 up and down, 3 with zero.
    expect(count("split")).toBe(60);
    expect(count("street")).toBe(12);
    expect(count("trio")).toBe(2);
    expect(count("corner")).toBe(22);
    expect(count("first-four")).toBe(1);
    expect(count("six-line")).toBe(11);
    expect(count("column")).toBe(3);
    expect(count("dozen")).toBe(3);
    expect(new Set(SPOTS.map((s) => s.id)).size).toBe(SPOTS.length);
    expect(SPOT_BY_ID.get("split-17-20")?.numbers).toEqual([17, 20]);
    expect(SPOT_BY_ID.get("column-1")?.numbers.slice(0, 3)).toEqual([1, 4, 7]);
  });

  it("gives every spot the house's one-in-37 edge", () => {
    // A bet covering k numbers that pays p to 1 returns k(p+1)/37 per chip.
    for (const spot of SPOTS) {
      const back = (spot.numbers.length * (PAYS[spot.kind] + 1)) / 37;
      expect(back).toBeCloseTo(36 / 37, 10);
    }
  });

  it("pays winning bets with their stakes and loses outside bets on zero", () => {
    const bets = { "straight-17": 10, red: 20, "split-17-20": 5, black: 30 };
    expect(settle(bets, 17)).toEqual({
      returned: 10 * 36 + 5 * 18 + 30 * 2,
      winners: ["straight-17", "split-17-20", "black"],
    });
    expect(settle({ red: 100, black: 100, low: 100 }, 0)).toEqual({
      returned: 0,
      winners: [],
    });
    expect(settle({ nonsense: 100 }, 5).returned).toBe(0);
  });
});
