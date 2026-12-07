// The hello game's rules, pure: a die roll per round, bet high (4-6) or low
// (1-3), even money. The first bet of a round starts its betting clock; when it
// runs out the die is rolled, winners are paid, and the result shows for a
// moment before the next round. No clock or randomness of its own.
import {
  wholeChips,
  type ChipEvent,
  type EngineResult,
  type Rng,
} from "@casino/sdk";

export const GAME_ID = "hello";
export const SEATS = 4;
export const MIN_BET = 10;
export const MAX_BET = 500;
export const BETTING_MS = 8_000;
export const RESULT_MS = 4_000;

export type Spot = "high" | "low";
export const SPOTS: readonly Spot[] = ["high", "low"];

export interface Bet {
  spot: Spot;
  amount: number;
}

export interface HelloState {
  id: string;
  round: number;
  seats: (string | null)[];
  phase: "betting" | "result";
  bets: Record<string, Bet>;
  /** When betting closes (epoch ms), once the round's first bet is in. */
  closesAt: number | null;
  /** When the shown result gives way to the next round. */
  resultUntil: number | null;
  lastRoll: number | null;
  /** What each player got back last round (stake and winnings), by id. */
  lastPayouts: Record<string, number>;
}

export type HelloAction =
  | { type: "sit"; playerId: string; seat: number }
  | { type: "leave"; playerId: string }
  | { type: "bet"; playerId: string; spot: Spot; amount: number };

export function createState(id: string): HelloState {
  return {
    id,
    round: 1,
    seats: Array.from({ length: SEATS }, () => null),
    phase: "betting",
    bets: {},
    closesAt: null,
    resultUntil: null,
    lastRoll: null,
    lastPayouts: {},
  };
}

export const seatOf = (state: HelloState, playerId: string): number =>
  state.seats.indexOf(playerId);

export const wins = (spot: Spot, roll: number): boolean =>
  spot === "high" ? roll >= 4 : roll <= 3;

const refuse = (error: string): EngineResult<HelloState> => ({
  ok: false,
  error,
});

export function applyAction(
  state: HelloState,
  action: HelloAction,
  now: number
): EngineResult<HelloState> {
  const seat = seatOf(state, action.playerId);
  switch (action.type) {
    case "sit": {
      if (seat !== -1) return refuse("you are already seated");
      if (
        !Number.isInteger(action.seat) ||
        action.seat < 0 ||
        action.seat >= SEATS
      ) {
        return refuse("no such seat");
      }
      if (state.seats[action.seat] !== null)
        return refuse("that seat is taken");
      const seats = state.seats.slice();
      seats[action.seat] = action.playerId;
      return { ok: true, state: { ...state, seats }, events: [] };
    }
    case "leave": {
      if (seat === -1) return refuse("you are not seated");
      if (state.bets[action.playerId])
        return refuse("your bet is still in play");
      const seats = state.seats.slice();
      seats[seat] = null;
      return { ok: true, state: { ...state, seats }, events: [] };
    }
    case "bet": {
      if (seat === -1) return refuse("sit down first");
      if (state.phase !== "betting") return refuse("betting is closed");
      if (state.bets[action.playerId])
        return refuse("you have already bet this round");
      if (
        !wholeChips(action.amount) ||
        action.amount < MIN_BET ||
        action.amount > MAX_BET
      ) {
        return refuse(`bets are ${MIN_BET} to ${MAX_BET} chips`);
      }
      const events: ChipEvent[] = [
        {
          type: "chipsCommitted",
          playerId: action.playerId,
          amount: action.amount,
          reason: "bet",
        },
      ];
      return {
        ok: true,
        state: {
          ...state,
          bets: {
            ...state.bets,
            [action.playerId]: { spot: action.spot, amount: action.amount },
          },
          closesAt: state.closesAt ?? now + BETTING_MS,
        },
        events,
      };
    }
  }
}

/** The step due at `now`: roll when betting has closed, or start the next round. */
export function tickState(
  state: HelloState,
  rng: Rng,
  now: number
): { state: HelloState; events: ChipEvent[] } | null {
  if (
    state.phase === "betting" &&
    state.closesAt !== null &&
    now >= state.closesAt
  ) {
    const roll = rng.int(6) + 1;
    const events: ChipEvent[] = [];
    const lastPayouts: Record<string, number> = {};
    for (const [playerId, bet] of Object.entries(state.bets)) {
      const paid = wins(bet.spot, roll) ? bet.amount * 2 : 0;
      lastPayouts[playerId] = paid;
      if (paid > 0)
        events.push({
          type: "chipsPaid",
          playerId,
          amount: paid,
          reason: "win",
        });
    }
    return {
      state: {
        ...state,
        phase: "result",
        bets: {},
        closesAt: null,
        resultUntil: state.closesAt + RESULT_MS,
        lastRoll: roll,
        lastPayouts,
      },
      events,
    };
  }
  if (
    state.phase === "result" &&
    state.resultUntil !== null &&
    now >= state.resultUntil
  ) {
    return {
      state: {
        ...state,
        phase: "betting",
        round: state.round + 1,
        resultUntil: null,
      },
      events: [],
    };
  }
  return null;
}
