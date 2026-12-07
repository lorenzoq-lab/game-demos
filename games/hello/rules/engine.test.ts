// hello's rules: seats, bets, the betting clock, rolls and payouts.
import { seededRng, type Rng } from "@casino/sdk";
import { describe, expect, it } from "vitest";
import {
  applyAction,
  BETTING_MS,
  createState,
  RESULT_MS,
  tickState,
  type HelloAction,
  type HelloState,
} from "./engine";

const roll = (n: number): Rng => ({ int: () => n - 1 });

function play(state: HelloState, action: HelloAction, now = 0): HelloState {
  const result = applyAction(state, action, now);
  if (!result.ok) throw new Error(result.error);
  return result.state;
}

describe("hello rules", () => {
  it("seats players one per seat and one seat each", () => {
    let s = play(createState("hello-1"), {
      type: "sit",
      playerId: "a",
      seat: 0,
    });
    expect(applyAction(s, { type: "sit", playerId: "b", seat: 0 }, 0)).toEqual({
      ok: false,
      error: "that seat is taken",
    });
    expect(applyAction(s, { type: "sit", playerId: "a", seat: 1 }, 0).ok).toBe(
      false
    );
    expect(applyAction(s, { type: "sit", playerId: "b", seat: 9 }, 0).ok).toBe(
      false
    );
    s = play(s, { type: "leave", playerId: "a" });
    expect(s.seats[0]).toBeNull();
  });

  it("takes one bet per round within the limits, and starts the clock", () => {
    let s = play(createState("hello-1"), {
      type: "sit",
      playerId: "a",
      seat: 0,
    });
    expect(
      applyAction(s, { type: "bet", playerId: "a", spot: "high", amount: 5 }, 0)
        .ok
    ).toBe(false);
    expect(
      applyAction(
        s,
        { type: "bet", playerId: "a", spot: "high", amount: 15.5 },
        0
      ).ok
    ).toBe(false);
    const result = applyAction(
      s,
      { type: "bet", playerId: "a", spot: "high", amount: 50 },
      1000
    );
    expect(result.ok && result.events).toEqual([
      { type: "chipsCommitted", playerId: "a", amount: 50, reason: "bet" },
    ]);
    s = play(s, { type: "bet", playerId: "a", spot: "high", amount: 50 }, 1000);
    expect(s.closesAt).toBe(1000 + BETTING_MS);
    expect(
      applyAction(
        s,
        { type: "bet", playerId: "a", spot: "low", amount: 50 },
        1100
      ).ok
    ).toBe(false);
    expect(applyAction(s, { type: "leave", playerId: "a" }, 1100).ok).toBe(
      false
    );
  });

  it("refuses bets from players who aren't seated", () => {
    expect(
      applyAction(
        createState("t"),
        { type: "bet", playerId: "x", spot: "low", amount: 10 },
        0
      ).ok
    ).toBe(false);
  });

  it("rolls when betting closes, pays winners even money, then starts the next round", () => {
    let s = play(createState("hello-1"), {
      type: "sit",
      playerId: "a",
      seat: 0,
    });
    s = play(s, { type: "sit", playerId: "b", seat: 1 });
    s = play(s, { type: "bet", playerId: "a", spot: "high", amount: 100 }, 0);
    s = play(s, { type: "bet", playerId: "b", spot: "low", amount: 20 }, 10);
    expect(tickState(s, roll(5), BETTING_MS - 1)).toBeNull();
    const step = tickState(s, roll(5), BETTING_MS);
    expect(step?.events).toEqual([
      { type: "chipsPaid", playerId: "a", amount: 200, reason: "win" },
    ]);
    s = step!.state;
    expect(s).toMatchObject({
      phase: "result",
      lastRoll: 5,
      bets: {},
      lastPayouts: { a: 200, b: 0 },
    });
    expect(tickState(s, roll(1), BETTING_MS + RESULT_MS - 1)).toBeNull();
    s = tickState(s, roll(1), BETTING_MS + RESULT_MS)!.state;
    expect(s).toMatchObject({ phase: "betting", round: 2, closesAt: null });
  });

  it("does nothing on the clock without bets", () => {
    expect(tickState(createState("t"), seededRng(1), 1e12)).toBeNull();
  });
});
