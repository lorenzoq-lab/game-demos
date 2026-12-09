// Sprint Royale's table rules: seats, one debit per paid spin, one payout per
// spin, Free Spins with retriggers, the Sprint Finish queue, the deadline,
// leaving, and what the view hides.
import type { ChipEvent, EngineResult } from "@casino/sdk";
import { describe, expect, it } from "vitest";
import { OPENING_REELS } from "./config";
import {
  applyAction,
  createState,
  retriggerAward,
  SETTLE_BY_MS,
  tickState,
  type SlotsAction,
  type SlotsState,
} from "./engine";
import { evaluateWins, type Outcome, type ReelResult } from "./slots";
import type { SymbolId } from "./symbols";
import { matrix, scripted } from "./testing";
import { viewOf } from "./view";

const loss = OPENING_REELS as unknown as ReelResult;
const top = (row: readonly SymbolId[]): ReelResult =>
  matrix([
    row,
    ["shoes", "wild", "medal", "shoes", "cap"],
    ["cap", "energy-drink", "medal", "stopwatch", "shoes"],
  ]);
const trophies = top(Array<SymbolId>(5).fill("trophy"));
/** Three Bonus symbols, no line win. */
const bonusBoard = top(["bonus", "cap", "bonus", "bib", "bonus"]);
/** Three Bonus and three Scatter symbols. */
const both = matrix([
  ["bonus", "cap", "bonus", "bib", "bonus"],
  ["scatter", "bib", "scatter", "cap", "scatter"],
  ["cap", "energy-drink", "medal", "stopwatch", "shoes"],
]);
const scatters = top(["scatter", "cap", "scatter", "bib", "scatter"]);

/** An action as a test writes it: for p1 unless it names a player. */
type TestAction = SlotsAction extends infer A
  ? A extends SlotsAction
    ? Omit<A, "playerId"> & { playerId?: string }
    : never
  : never;

function table(grids: readonly ReelResult[] = [], other?: () => number) {
  const rng = scripted(grids, loss, other);
  let state = createState("sprint-royale-1");
  let now = 1_000;
  const events: ChipEvent[] = [];
  const act = (action: TestAction): EngineResult<SlotsState> => {
    const result = applyAction(
      state,
      { playerId: "p1", ...action } as SlotsAction,
      rng,
      now
    );
    if (result.ok) {
      state = result.state;
      events.push(...result.events);
    }
    return result;
  };
  const sum = (type: ChipEvent["type"]) =>
    events.filter((e) => e.type === type).reduce((s, e) => s + e.amount, 0);
  return {
    rng,
    act,
    events,
    state: () => state,
    view: (id = "p1") => viewOf(state, id),
    machine: () => state.players.p1!,
    committed: () => sum("chipsCommitted"),
    paidOut: () => sum("chipsPaid"),
    advance: (ms: number) => {
      now += ms;
      for (let step = tickState(state, rng, now); step; ) {
        state = step.state;
        events.push(...step.events);
        step = tickState(state, rng, now);
      }
    },
  };
}

const seated = (grids?: readonly ReelResult[], other?: () => number) => {
  const t = table(grids, other);
  expect(t.act({ type: "sit", seat: 0 }).ok).toBe(true);
  return t;
};

describe("seats", () => {
  it("seats a player at a fresh machine and refuses a taken seat", () => {
    const t = table();
    expect(t.act({ type: "spin", amount: 200 })).toEqual({
      ok: false,
      error: "sit down first",
    });
    expect(t.act({ type: "sit", seat: 0 }).ok).toBe(true);
    expect(t.act({ type: "sit", seat: 1 }).ok).toBe(false);
    expect(t.act({ type: "sit", seat: 0, playerId: "p2" }).ok).toBe(false);
    expect(t.act({ type: "sit", seat: 6, playerId: "p2" }).ok).toBe(false);
    expect(t.view().reels).toEqual(OPENING_REELS);
    expect(t.view().yourSeat).toBe(0);
    expect(t.view().freeSeat).toBe(1);
  });
});

describe("paid spins", () => {
  it("take the bet once, draw at once, and pay once when settled", () => {
    const t = seated([trophies]);
    expect(t.act({ type: "spin", amount: 200 }).ok).toBe(true);
    expect(t.committed()).toBe(200);
    expect(t.rng.draws()).toBe(15);
    expect(t.act({ type: "spin", amount: 200 }).ok).toBe(false);
    const spin = t.view().spin!;
    expect(spin.result).toEqual(trophies);
    expect(spin.outcome.totalWin).toBe(667);
    // The grid on show changes only when the spin is settled.
    expect(t.view().reels).toEqual(OPENING_REELS);
    expect(t.act({ type: "settle" }).ok).toBe(true);
    expect(t.paidOut()).toBe(667);
    expect(t.view().reels).toEqual(trophies);
    expect(t.view().last?.id).toBe(spin.id);
    expect(t.act({ type: "settle" }).ok).toBe(true);
    expect(t.paidOut()).toBe(667);
    expect(t.state().ref).toBe(spin.id);
  });

  it("take any whole Total Bet from the minimum", () => {
    const t = seated();
    for (const amount of [99, 0, -100, 200.5])
      expect(t.act({ type: "spin", amount }).ok).toBe(false);
    expect(t.act({ type: "spin" }).ok).toBe(false);
    expect(t.act({ type: "spin", amount: 237 }).ok).toBe(true);
    expect(t.committed()).toBe(237);
  });

  it("are paid at the deadline when the panel never settles", () => {
    const t = seated([trophies]);
    t.act({ type: "spin", amount: 200 });
    t.advance(SETTLE_BY_MS - 1);
    expect(t.view().spin).not.toBeNull();
    t.advance(1);
    expect(t.view().spin).toBeNull();
    expect(t.paidOut()).toBe(667);
  });
});

describe("Free Spins", () => {
  it("award ten at the locked bet, cost nothing, and add up their wins", () => {
    const grids = [scatters, trophies, ...Array<ReelResult>(9).fill(loss)];
    const t = seated(grids);
    t.act({ type: "spin", amount: 300 });
    t.act({ type: "settle" });
    expect(t.view().freeSpins).toMatchObject({
      phase: "trigger",
      remaining: 10,
      bet: 300,
      totalWin: 0,
    });
    // Paid spins wait; the next spin is free, whatever amount is sent.
    expect(t.act({ type: "spin", amount: 5000 }).ok).toBe(true);
    expect(t.view().spin).toMatchObject({ kind: "free", bet: 300 });
    expect(t.view().freeSpins!.remaining).toBe(9);
    t.act({ type: "settle" });
    for (let i = 0; i < 9; i += 1) {
      t.act({ type: "spin" });
      t.act({ type: "settle" });
    }
    const win = evaluateWins(trophies, 300).totalWin;
    expect(t.view().freeSpins).toMatchObject({
      phase: "completed",
      remaining: 0,
      played: 10,
      totalWin: win,
    });
    expect(t.committed()).toBe(300);
    expect(t.paidOut()).toBe(win);
    expect(t.act({ type: "spin", amount: 200 })).toEqual({
      ok: false,
      error: "the Free Spins are over",
    });
    expect(t.act({ type: "continue" }).ok).toBe(true);
    expect(t.view().freeSpins).toBeNull();
    expect(t.act({ type: "spin", amount: 200 }).ok).toBe(true);
  });

  it("retrigger five more, even on the last spin", () => {
    const grids = [scatters, ...Array<ReelResult>(9).fill(loss), scatters];
    const t = seated(grids);
    t.act({ type: "spin", amount: 200 });
    t.act({ type: "settle" });
    for (let i = 0; i < 10; i += 1) {
      t.act({ type: "spin" });
      if (i === 9) expect(t.view().spin!.outcome.freeSpinCount).toBe(5);
      t.act({ type: "settle" });
    }
    expect(t.view().freeSpins).toMatchObject({
      phase: "retrigger",
      remaining: 5,
      totalAwarded: 15,
      played: 10,
    });
  });

  it("stop at fifty awarded: capped Scatters add none and show their line win", () => {
    // Every Free Spin wins on the top line and lands three Scatters.
    const scatterWin = matrix([
      ["trophy", "trophy", "trophy", "cap", "bib"],
      ["scatter", "cap", "scatter", "bib", "scatter"],
      ["cap", "bib", "medal", "shoes", "trophy"],
    ]);
    const t = seated([scatters, ...Array<ReelResult>(60).fill(scatterWin)]);
    t.act({ type: "spin", amount: 200 });
    t.act({ type: "settle" });
    const awarded: number[] = [];
    let capped: Outcome | null = null;
    while (t.view().freeSpins && t.view().freeSpins!.phase !== "completed") {
      t.act({ type: "spin" });
      const { outcome } = t.view().spin!;
      if (outcome.freeSpinCount === 0) capped ??= outcome;
      t.act({ type: "settle" });
      awarded.push(t.view().freeSpins!.totalAwarded);
    }
    expect(awarded.slice(0, 8)).toEqual([15, 20, 25, 30, 35, 40, 45, 50]);
    expect(t.view().freeSpins).toMatchObject({
      phase: "completed",
      remaining: 0,
      totalAwarded: 50,
      played: 50,
      totalWin: 50 * evaluateWins(scatterWin, 200).totalWin,
    });
    expect(capped).toMatchObject({
      freeSpinsActivated: true,
      freeSpinCount: 0,
      presentationId: "winning",
    });
  });

  it("add only what is left under the cap", () => {
    expect(retriggerAward(10)).toBe(5);
    expect(retriggerAward(45)).toBe(5);
    expect(retriggerAward(48)).toBe(2);
    expect(retriggerAward(50)).toBe(0);
  });
});

describe("Sprint Finish", () => {
  it("opens one entry per qualifying spin and pays each distinct pick once", () => {
    const t = seated([bonusBoard], () => 0);
    t.act({ type: "spin", amount: 200 });
    t.act({ type: "settle" });
    const bonus = t.view().bonus!;
    expect(bonus).toMatchObject({ phase: "selecting", bet: 200, totalWin: 0 });
    expect(t.rng.others()).toBe(4);
    expect(t.act({ type: "spin", amount: 200 }).ok).toBe(false);
    for (const spot of ["-1", "5", "0.5", "x"])
      expect(t.act({ type: "pick", spot }).ok).toBe(false);
    // The board, shuffled with zeros, is [2, 3, 4, 5, 1].
    let total = 0;
    for (const [spot, multiplier] of [
      ["0", 2],
      ["2", 4],
      ["4", 1],
    ] as const) {
      expect(t.act({ type: "pick", spot }).ok).toBe(true);
      expect(t.act({ type: "pick", spot }).ok).toBe(false);
      total += Math.round((200 * multiplier) / 3);
      expect(t.paidOut()).toBe(total);
    }
    expect(t.view().bonus).toMatchObject({
      phase: "completed",
      totalWin: total,
    });
    expect(t.act({ type: "pick", spot: "1" }).ok).toBe(false);
    expect(t.act({ type: "continue" }).ok).toBe(true);
    expect(t.act({ type: "continue" }).ok).toBe(false);
    expect(t.view().bonus).toBeNull();
    expect(t.paidOut()).toBe(total);
  });

  it("never shows the hidden flags", () => {
    const t = seated([bonusBoard], () => 0);
    t.act({ type: "spin", amount: 200 });
    t.act({ type: "settle" });
    t.act({ type: "pick", spot: "1" });
    const text = JSON.stringify(t.view());
    expect(text).not.toContain("board");
    expect(t.view().bonus!.selections).toEqual([
      { index: 1, multiplier: 3, amount: 200 },
    ]);
  });

  it("waits for Free Spins, then plays the entries oldest first", () => {
    const grids = [both, bonusBoard, ...Array<ReelResult>(9).fill(loss)];
    const t = seated(grids);
    t.act({ type: "spin", amount: 200 });
    t.act({ type: "settle" });
    expect(t.view().freeSpins!.remaining).toBe(10);
    expect(t.view().bonus).toBeNull();
    expect(t.view().bonusQueue).toBe(1);
    for (let i = 0; i < 10; i += 1) {
      t.act({ type: "spin" });
      t.act({ type: "settle" });
    }
    expect(t.view().bonusQueue).toBe(2);
    t.act({ type: "continue" });
    const first = t.view().bonus!;
    expect(first.id).toBe(1);
    expect(t.view().bonusQueue).toBe(1);
    for (const spot of ["0", "1", "2"]) t.act({ type: "pick", spot });
    t.act({ type: "continue" });
    expect(t.view().bonus!.id).toBe(2);
    expect(t.view().bonusQueue).toBe(0);
  });
});

describe("leaving", () => {
  it("frees the seat and pays everything owed: the spin, Free Spins and bonuses", () => {
    const grids = [both, trophies, ...Array<ReelResult>(8).fill(loss), loss];
    const t = seated(grids, () => 0);
    t.act({ type: "spin", amount: 200 });
    t.act({ type: "settle" });
    t.act({ type: "spin" });
    // Leave mid-spin, nine Free Spins and a Sprint Finish still owed.
    expect(t.act({ type: "leave" }).ok).toBe(true);
    expect(t.view().yourSeat).toBe(-1);
    expect(t.state().players.p1).toBeUndefined();
    // Flags 0, 1, 2 of [2, 3, 4, 5, 1]: 2 + 3 + 4 Line Bets.
    const bonus = [2, 3, 4].reduce((s, m) => s + Math.round((200 * m) / 3), 0);
    expect(t.paidOut()).toBe(evaluateWins(trophies, 200).totalWin + bonus);
    expect(t.rng.draws()).toBe(15 * 11);
  });
});
