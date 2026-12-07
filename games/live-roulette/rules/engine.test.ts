// live-roulette's table rules: seats, chips on the layout, the spin and its
// payout.
import type { Rng } from "@casino/sdk";
import { describe, expect, it } from "vitest";
import {
  applyAction,
  createState,
  HISTORY_LENGTH,
  MAX_STAKE,
  SETTLE_BY_MS,
  tickState,
  type RouletteAction,
  type RouletteState,
} from "./engine";

const pocket = (n: number): Rng => ({ int: () => n });
const any = pocket(0);

function play(
  state: RouletteState,
  action: RouletteAction,
  now = 0,
  rng: Rng = any
): RouletteState {
  const result = applyAction(state, action, rng, now);
  if (!result.ok) throw new Error(result.error);
  return result.state;
}

function events(state: RouletteState, action: RouletteAction, rng = any) {
  const result = applyAction(state, action, rng, 0);
  if (!result.ok) throw new Error(result.error);
  return result.events;
}

const refused = (state: RouletteState, action: RouletteAction): string => {
  const result = applyAction(state, action, any, 0);
  return result.ok ? "" : result.error;
};

const seated = (...ids: string[]): RouletteState =>
  ids.reduce(
    (s, playerId, seat) => play(s, { type: "sit", playerId, seat }),
    createState("live-roulette-1")
  );

const bet = (playerId: string, spot: string, amount: number) =>
  ({ type: "bet", playerId, spot, amount }) as const;

describe("live-roulette rules", () => {
  it("seats players one per seat and one seat each", () => {
    const s = seated("a");
    expect(refused(s, { type: "sit", playerId: "b", seat: 0 })).toBe(
      "that seat is taken"
    );
    expect(refused(s, { type: "sit", playerId: "a", seat: 1 })).toBe(
      "you are already seated"
    );
    expect(refused(s, { type: "sit", playerId: "b", seat: 6 })).toBe(
      "no such seat"
    );
    expect(refused(s, bet("x", "red", 5))).toBe("sit down first");
  });

  it("takes each chip from the balance as it goes down", () => {
    const s = seated("a");
    expect(events(s, bet("a", "red", 25))).toEqual([
      { type: "chipsCommitted", playerId: "a", amount: 25, reason: "bet" },
    ]);
    expect(refused(s, bet("a", "red", 7))).toBe("chips are 5, 25, 100, 500");
    expect(refused(s, bet("a", "nowhere", 5))).toBe("no such bet");
    let full = s;
    for (let i = 0; i < MAX_STAKE / 500; i++)
      full = play(full, bet("a", "black", 500));
    expect(refused(full, bet("a", "red", 5))).toBe(
      `the most on the layout is ${MAX_STAKE}`
    );
  });

  it("gives chips back by spot, by undo, by clear, and on leaving", () => {
    let s = seated("a");
    s = play(s, bet("a", "red", 25));
    s = play(s, bet("a", "straight-7", 5));
    s = play(s, bet("a", "red", 100));
    expect(s.players.a?.bets).toEqual({ red: 125, "straight-7": 5 });

    expect(events(s, { type: "unbet", playerId: "a", spot: "red" })).toEqual([
      { type: "chipsPaid", playerId: "a", amount: 100, reason: "bet returned" },
    ]);
    s = play(s, { type: "unbet", playerId: "a", spot: "red" });
    s = play(s, { type: "undo", playerId: "a" });
    expect(s.players.a?.bets).toEqual({ red: 25 });
    expect(events(s, { type: "clear", playerId: "a" })).toEqual([
      { type: "chipsPaid", playerId: "a", amount: 25, reason: "bet returned" },
    ]);
    expect(events(s, { type: "leave", playerId: "a" })).toEqual([
      { type: "chipsPaid", playerId: "a", amount: 25, reason: "bet returned" },
    ]);
    s = play(s, { type: "leave", playerId: "a" });
    expect(s.seats[0]).toBeNull();
    expect(s.players.a).toBeUndefined();
  });

  it("spins, closes the layout, and pays when the player settles", () => {
    let s = seated("a", "b");
    s = play(s, bet("a", "straight-17", 5));
    s = play(s, bet("a", "black", 25));
    s = play(s, bet("b", "red", 5));
    s = play(s, { type: "spin", playerId: "a" }, 1000, pocket(17));
    const spin = s.players.a?.spin;
    expect(spin).toMatchObject({
      result: 17,
      staked: 30,
      returned: 5 * 36 + 25 * 2,
      winners: ["straight-17", "black"],
      settleBy: 1000 + SETTLE_BY_MS,
    });
    // b's round is their own: still open, chips still down.
    expect(s.players.b?.bets).toEqual({ red: 5 });
    expect(refused(s, bet("a", "red", 5))).toBe("the wheel is still spinning");
    expect(refused(s, { type: "leave", playerId: "a" })).toBe(
      "your spin is still in play"
    );

    expect(events(s, { type: "settle", playerId: "a" })).toEqual([
      { type: "chipsPaid", playerId: "a", amount: 230, reason: "win" },
    ]);
    s = play(s, { type: "settle", playerId: "a" });
    expect(s.players.a).toMatchObject({
      spin: null,
      bets: {},
      history: [17],
      last: { result: 17, returned: 230 },
    });
    // Settling again (the deadline came first) does nothing.
    expect(events(s, { type: "settle", playerId: "a" })).toEqual([]);
  });

  it("pays on the clock if the player's panel never settles", () => {
    let s = seated("a");
    s = play(s, bet("a", "red", 5));
    s = play(s, { type: "spin", playerId: "a" }, 0, pocket(1));
    expect(tickState(s, any, SETTLE_BY_MS - 1)).toBeNull();
    const step = tickState(s, any, SETTLE_BY_MS);
    expect(step?.events).toEqual([
      { type: "chipsPaid", playerId: "a", amount: 10, reason: "win" },
    ]);
    expect(step && tickState(step.state, any, SETTLE_BY_MS)).toBeNull();
  });

  it("refers every chip of a round to that round, and numbers rounds apart", () => {
    let s = seated("a", "b");
    const a = s.players.a!.round;
    const b = s.players.b!.round;
    expect(a).not.toBe(b);
    s = play(s, bet("a", "red", 5));
    expect(s.ref).toBe(a);
    s = play(s, { type: "spin", playerId: "a" });
    expect(s.ref).toBe(a);
    expect(s.players.a!.round).not.toBe(a);
    s = play(s, bet("b", "red", 5));
    expect(s.ref).toBe(b);
    s = play(s, { type: "settle", playerId: "a" });
    expect(s.ref).toBe(a);
  });

  it("repeats the last round's bets on an empty layout", () => {
    let s = seated("a");
    expect(refused(s, { type: "rebet", playerId: "a" })).toBe(
      "no round to repeat"
    );
    s = play(s, bet("a", "red", 25));
    s = play(s, bet("a", "dozen-2", 5));
    s = play(s, { type: "spin", playerId: "a" });
    s = play(s, { type: "settle", playerId: "a" });
    expect(events(s, { type: "rebet", playerId: "a" })).toEqual([
      { type: "chipsCommitted", playerId: "a", amount: 30, reason: "bet" },
    ]);
    s = play(s, { type: "rebet", playerId: "a" });
    expect(s.players.a?.bets).toEqual({ red: 25, "dozen-2": 5 });
    expect(refused(s, { type: "rebet", playerId: "a" })).toBe(
      "clear the layout first"
    );
    expect(refused(seated("b"), { type: "spin", playerId: "b" })).toBe(
      "place a bet first"
    );
  });

  it("keeps the last few results, newest first", () => {
    let s = seated("a");
    for (let n = 1; n <= HISTORY_LENGTH + 2; n++) {
      s = play(s, bet("a", "red", 5));
      s = play(s, { type: "spin", playerId: "a" }, 0, pocket(n));
      s = play(s, { type: "settle", playerId: "a" });
    }
    const history = s.players.a!.history;
    expect(history).toHaveLength(HISTORY_LENGTH);
    expect(history[0]).toBe(HISTORY_LENGTH + 2);
  });
});
