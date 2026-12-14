// The table's stakes as the bet bar and the challenge form offer them: its
// tier's limits (the view's), with no limit (the gods' court) bounded by the
// player's chips, so the buttons and the slider have an end. The engine
// holds a bet to the tier's real limits whatever is offered here.
import type { RockPaperScissorsView } from "../rules/view";

type Limits = RockPaperScissorsView["limits"];

export type OfferedLimits = Omit<Limits, "challengeMax" | "wagerMax"> & {
  challengeMax: number;
  wagerMax: number;
};

/** The most in `step`s from `min` that `balance` covers; `min` at the least. */
function cap(min: number, step: number, balance: number | null): number {
  // without a balance yet, a handful of steps
  if (balance === null) return min + 10 * step;
  if (balance <= min) return min;
  return min + Math.floor((balance - min) / step) * step;
}

/** The table's limits, with no limit bounded by the player's chips. */
export function offeredLimits(
  limits: Limits,
  balance: number | null
): OfferedLimits {
  return {
    ...limits,
    challengeMax:
      limits.challengeMax ??
      cap(limits.challengeMin, limits.challengeStep, balance),
    wagerMax:
      limits.wagerMax ?? cap(limits.wagerMin, limits.wagerStep, balance),
  };
}
