/**
 * What every table game shares with the game server: chip movements and the shape of a rules engine.
 *
 * Each game is a pure engine (no I/O, no clock of its own): the server passes the time in, injects the random number
 * source, and moves the chips the engine's events ask for through the ledger. Chips leave a player's balance only on
 * an action they take (`chipsCommitted`, at most one per action), and come back on actions or on the clock
 * (`chipsPaid`).
 */

export type ChipEvent =
  /** Chips leave the player's balance (a bet, a double, a buy-in). */
  | { type: "chipsCommitted"; playerId: string; amount: number; reason: string }
  /** Chips return to the player's balance (winnings with the stake, a refund, a cash-out). */
  | { type: "chipsPaid"; playerId: string; amount: number; reason: string };

export type EngineResult<S> =
  | { ok: true; state: S; events: ChipEvent[] }
  | { ok: false; error: string };

/** True for a positive whole number of chips that is a multiple of `step`. */
export function wholeChips(amount: unknown, step = 1): amount is number {
  return (
    typeof amount === "number" &&
    Number.isInteger(amount) &&
    amount > 0 &&
    amount % step === 0
  );
}
