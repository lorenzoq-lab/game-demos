// The RTP maths against the game itself: the line evaluation against
// slots.ts's on every possible payline, and the whole return against the
// engine playing seeded spins (each paid spin, then everything it started,
// played out by leaving).
import { seededRng } from "@casino/sdk";
import { describe, expect, it } from "vitest";
import { PAYTABLE, SYMBOL_WEIGHTS } from "./config";
import { applyAction, createState, type SlotsState } from "./engine";
import {
  atLeast,
  CURRENT,
  lineDistribution,
  lineMultiplier,
  freeSpinsPerFeature,
  slotReturn,
} from "./rtp";
import { evaluateWins, type ReelResult } from "./slots";
import { SYMBOL_IDS, type SymbolId } from "./symbols";

const MIDDLE = [{ id: "middle", rows: [1, 1, 1, 1, 1] }] as const;
const TOTAL = SYMBOL_IDS.reduce((sum, id) => sum + SYMBOL_WEIGHTS[id], 0);

describe("the line maths", () => {
  it("scores every payline as slots.ts does, with the same chances", () => {
    const expected = new Map<number, number>();
    const line: SymbolId[] = [];
    let checked = 0;
    const visit = (p: number): void => {
      if (line.length === 5) {
        const reels = line.map((id) => [
          "cap",
          id,
          "cap",
        ]) as unknown as ReelResult;
        // 300 chips: a Line Bet of exactly 100, so no rounding ties.
        const [win] = evaluateWins(reels, 300, MIDDLE).wins;
        const multiple = win ? PAYTABLE[win.symbol][win.count as 3 | 4 | 5] : 0;
        expect(lineMultiplier(line, PAYTABLE)).toBe(multiple);
        expected.set(multiple, (expected.get(multiple) ?? 0) + p);
        checked += 1;
        return;
      }
      for (const id of SYMBOL_IDS) {
        line.push(id);
        visit((p * SYMBOL_WEIGHTS[id]) / TOTAL);
        line.pop();
      }
    };
    visit(1);
    expect(checked).toBe(SYMBOL_IDS.length ** 5);
    const pruned = lineDistribution(CURRENT);
    expect([...pruned.keys()].sort((a, b) => a - b)).toEqual(
      [...expected.keys()].sort((a, b) => a - b)
    );
    for (const [multiple, p] of expected)
      expect(pruned.get(multiple)).toBeCloseTo(p, 12);
  });

  it("counts cells binomially", () => {
    expect(atLeast(0, 15, 0.3)).toBe(1);
    expect(atLeast(1, 2, 0.5)).toBeCloseTo(0.75, 12);
    expect(atLeast(3, 3, 0.5)).toBeCloseTo(0.125, 12);
  });
});

describe("the whole return", () => {
  it("counts a feature's Free Spins up to the cap", () => {
    // No cap: F / (1 − R·q); a cap far off changes almost nothing.
    expect(freeSpinsPerFeature(10, 5, Infinity, 0.1)).toBeCloseTo(20, 12);
    expect(freeSpinsPerFeature(10, 5, 2_000, 0.1)).toBeCloseTo(20, 9);
    // Always retriggering stops at the cap; never retriggering plays F.
    expect(freeSpinsPerFeature(10, 5, 50, 1)).toBe(50);
    expect(freeSpinsPerFeature(10, 5, 50, 0)).toBe(10);
    // A cap of F + 2: the one retrigger adds only two.
    expect(freeSpinsPerFeature(10, 5, 12, 0.5)).toBeCloseTo(
      10 + 2 * (1 - 0.5 ** 10),
      12
    );
  });

  it("matches the engine playing seeded spins", () => {
    const bet = 300;
    const spins = 40_000;
    const rng = seededRng(20261208);
    let state: SlotsState = createState("rtp");
    const returns: number[] = [];
    // Paid spins that started each feature: the Free Spins term is too small
    // a part of the return to show in it, so its chance is held on its own.
    let freeSpins = 0;
    let bonuses = 0;
    for (let i = 0; i < spins; i += 1) {
      let back = 0;
      for (const action of [
        { type: "sit", playerId: "p", seat: 0 },
        { type: "spin", playerId: "p", amount: bet },
        { type: "leave", playerId: "p" },
      ] as const) {
        const result = applyAction(state, action, rng, 0);
        if (!result.ok) throw new Error(result.error);
        state = result.state;
        const outcome = state.players.p?.spin?.outcome;
        if (action.type === "spin" && outcome) {
          if (outcome.freeSpinsActivated) freeSpins += 1;
          if (outcome.bonusActivated) bonuses += 1;
        }
        for (const event of result.events)
          if (event.type === "chipsPaid") back += event.amount;
      }
      returns.push(back / bet);
    }
    const mean = returns.reduce((a, b) => a + b, 0) / spins;
    const variance =
      returns.reduce((sum, r) => sum + (r - mean) ** 2, 0) / (spins - 1);
    const error = Math.sqrt(variance / spins);
    const maths = slotReturn(CURRENT, bet);
    // Four standard errors each: a missing part of the maths (Sprint Finish
    // is about a quarter of the return) moves it further than the noise does.
    expect(Math.abs(mean - maths.total)).toBeLessThan(4 * error);
    for (const [seen, chance] of [
      [freeSpins, maths.freeSpinsChance],
      [bonuses, maths.bonusChance],
    ] as const)
      expect(Math.abs(seen / spins - chance)).toBeLessThan(
        4 * Math.sqrt((chance * (1 - chance)) / spins)
      );
  });
});
