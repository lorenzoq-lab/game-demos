// live-roulette's table rules, pure. Player-paced: each seated player has a
// round of their own at the table. Chips go down one at a time (each a bet
// action, taken from the balance at once) and can be taken back until the
// player spins. The spin draws the pocket at once; the round is paid when the
// player's ball lands (their panel sends settle) or, at the latest, when the
// settle deadline passes. No clock or randomness of its own.
import {
  wholeChips,
  type ChipEvent,
  type EngineResult,
  type Rng,
} from "@casino/sdk";
import { POCKETS, settle, SPOT_BY_ID, totalStake, type Bets } from "./wheel";

export const GAME_ID = "live-roulette";
export const SEATS = 6;
/** The chips a bet action can put down. */
export const CHIP_VALUES = [5, 25, 100, 500] as const;
/** Most chips on the layout in one round. */
export const MAX_STAKE = 10_000;
/**
 * A spin is paid when the player's ball lands, or at the latest this long
 * after it starts: the dealer's spin and the wheel close-up take about 14 s,
 * plus loading.
 */
export const SETTLE_BY_MS = 30_000;
export const HISTORY_LENGTH = 12;

/** A chip as it went down, for undo. */
export interface Placement {
  spot: string;
  amount: number;
}

export interface Spin {
  /** The round number: the ledger reference's suffix. */
  round: number;
  bets: Bets;
  result: number;
  staked: number;
  /** Winnings plus the stakes of winning bets. */
  returned: number;
  winners: string[];
  /** When the round is paid if the player's panel hasn't settled it. */
  settleBy: number;
}

/** One seated player's own round. */
export interface PlayerRound {
  /** The round the chips on the layout belong to. */
  round: number;
  bets: Bets;
  placed: Placement[];
  /** The spin in play, until it is paid. */
  spin: Spin | null;
  /** The last paid round. */
  last: Omit<Spin, "settleBy"> | null;
  /** Recent results, newest first. */
  history: number[];
}

export interface RouletteState {
  id: string;
  /** The next round number to hand out. */
  nextRound: number;
  /** The round the last chip movement belonged to (the ledger reference). */
  ref: number;
  seats: (string | null)[];
  players: Record<string, PlayerRound>;
}

export type RouletteAction =
  | { type: "sit"; playerId: string; seat: number }
  | { type: "leave"; playerId: string }
  | { type: "bet"; playerId: string; spot: string; amount: number }
  | { type: "unbet"; playerId: string; spot: string }
  | { type: "undo"; playerId: string }
  | { type: "clear"; playerId: string }
  | { type: "rebet"; playerId: string }
  | { type: "spin"; playerId: string }
  | { type: "settle"; playerId: string };

export function createState(id: string): RouletteState {
  return {
    id,
    nextRound: 1,
    ref: 0,
    seats: Array.from({ length: SEATS }, () => null),
    players: {},
  };
}

export const seatOf = (state: RouletteState, playerId: string): number =>
  state.seats.indexOf(playerId);

const refuse = (error: string): EngineResult<RouletteState> => ({
  ok: false,
  error,
});

const ok = (
  state: RouletteState,
  events: ChipEvent[] = []
): EngineResult<RouletteState> => ({ ok: true, state, events });

const paid = (playerId: string, amount: number, reason: string): ChipEvent[] =>
  amount > 0 ? [{ type: "chipsPaid", playerId, amount, reason }] : [];

/** The player's round with these bets, and the state with it. */
function withRound(
  state: RouletteState,
  playerId: string,
  round: PlayerRound
): RouletteState {
  return {
    ...state,
    ref: round.round,
    players: { ...state.players, [playerId]: round },
  };
}

/** Takes the placement at `index` off the layout, refunding it. */
function takeBack(
  state: RouletteState,
  playerId: string,
  round: PlayerRound,
  index: number
): EngineResult<RouletteState> {
  const { spot, amount } = round.placed[index]!;
  const bets = { ...round.bets };
  const left = (bets[spot] ?? 0) - amount;
  if (left > 0) bets[spot] = left;
  else delete bets[spot];
  const placed = round.placed.filter((_, i) => i !== index);
  return ok(
    withRound(state, playerId, { ...round, bets, placed }),
    paid(playerId, amount, "bet returned")
  );
}

/** Pays the player's spin and makes it their last round. */
function payOut(
  state: RouletteState,
  playerId: string
): { state: RouletteState; events: ChipEvent[] } | null {
  const round = state.players[playerId];
  if (!round?.spin) return null;
  const { settleBy: _, ...spin } = round.spin;
  return {
    state: {
      ...withRound(state, playerId, {
        ...round,
        spin: null,
        last: spin,
        history: [spin.result, ...round.history].slice(0, HISTORY_LENGTH),
      }),
      // The winnings belong to the spin's round, not the one now open.
      ref: spin.round,
    },
    events: paid(playerId, spin.returned, "win"),
  };
}

export function applyAction(
  state: RouletteState,
  action: RouletteAction,
  rng: Rng,
  now: number
): EngineResult<RouletteState> {
  const { playerId } = action;
  const seat = seatOf(state, playerId);
  if (action.type === "sit") {
    if (seat !== -1) return refuse("you are already seated");
    if (
      !Number.isInteger(action.seat) ||
      action.seat < 0 ||
      action.seat >= SEATS
    )
      return refuse("no such seat");
    if (state.seats[action.seat] !== null) return refuse("that seat is taken");
    const seats = state.seats.slice();
    seats[action.seat] = playerId;
    const round: PlayerRound = {
      round: state.nextRound,
      bets: {},
      placed: [],
      spin: null,
      last: null,
      history: [],
    };
    return ok({
      ...state,
      seats,
      nextRound: state.nextRound + 1,
      players: { ...state.players, [playerId]: round },
    });
  }

  const round = state.players[playerId];
  if (seat === -1 || !round) return refuse("sit down first");

  switch (action.type) {
    case "leave": {
      if (round.spin) return refuse("your spin is still in play");
      // Chips still on the layout go back to the player.
      const seats = state.seats.slice();
      seats[seat] = null;
      const { [playerId]: _, ...players } = state.players;
      return ok(
        { ...state, ref: round.round, seats, players },
        paid(playerId, totalStake(round.bets), "bet returned")
      );
    }
    case "settle": {
      // Already paid (the deadline came first): nothing to do.
      const step = payOut(state, playerId);
      return step ? ok(step.state, step.events) : ok(state);
    }
  }

  if (round.spin) return refuse("the wheel is still spinning");

  switch (action.type) {
    case "bet": {
      if (!SPOT_BY_ID.has(action.spot)) return refuse("no such bet");
      if (
        !wholeChips(action.amount) ||
        !(CHIP_VALUES as readonly number[]).includes(action.amount)
      )
        return refuse(`chips are ${CHIP_VALUES.join(", ")}`);
      if (totalStake(round.bets) + action.amount > MAX_STAKE)
        return refuse(`the most on the layout is ${MAX_STAKE}`);
      return ok(
        withRound(state, playerId, {
          ...round,
          bets: {
            ...round.bets,
            [action.spot]: (round.bets[action.spot] ?? 0) + action.amount,
          },
          placed: [
            ...round.placed,
            { spot: action.spot, amount: action.amount },
          ],
        }),
        [
          {
            type: "chipsCommitted",
            playerId,
            amount: action.amount,
            reason: "bet",
          },
        ]
      );
    }
    case "unbet": {
      const index = round.placed.findLastIndex((p) => p.spot === action.spot);
      if (index < 0) return refuse("no chip there");
      return takeBack(state, playerId, round, index);
    }
    case "undo": {
      if (round.placed.length === 0) return refuse("no chip to take back");
      return takeBack(state, playerId, round, round.placed.length - 1);
    }
    case "clear": {
      const staked = totalStake(round.bets);
      if (staked === 0) return refuse("no chips on the layout");
      return ok(
        withRound(state, playerId, { ...round, bets: {}, placed: [] }),
        paid(playerId, staked, "bet returned")
      );
    }
    case "rebet": {
      if (!round.last) return refuse("no round to repeat");
      if (totalStake(round.bets) > 0) return refuse("clear the layout first");
      const bets = round.last.bets;
      return ok(
        withRound(state, playerId, {
          ...round,
          bets: { ...bets },
          placed: Object.entries(bets).map(([spot, amount]) => ({
            spot,
            amount,
          })),
        }),
        [
          {
            type: "chipsCommitted",
            playerId,
            amount: totalStake(bets),
            reason: "bet",
          },
        ]
      );
    }
    case "spin": {
      const staked = totalStake(round.bets);
      if (staked === 0) return refuse("place a bet first");
      const result = rng.int(POCKETS);
      const { returned, winners } = settle(round.bets, result);
      return ok({
        ...withRound(state, playerId, {
          ...round,
          // The next chips belong to the next round.
          round: state.nextRound,
          bets: {},
          placed: [],
          spin: {
            round: round.round,
            bets: round.bets,
            result,
            staked,
            returned,
            winners,
            settleBy: now + SETTLE_BY_MS,
          },
        }),
        ref: round.round,
        nextRound: state.nextRound + 1,
      });
    }
  }
}

/** The step due at `now`: pays the earliest spin past its deadline. */
export function tickState(
  state: RouletteState,
  _rng: Rng,
  now: number
): { state: RouletteState; events: ChipEvent[] } | null {
  let due: [string, number] | null = null;
  for (const [playerId, round] of Object.entries(state.players)) {
    const by = round.spin?.settleBy;
    if (by !== undefined && now >= by && (!due || by < due[1]))
      due = [playerId, by];
  }
  return due ? payOut(state, due[0]) : null;
}

/** Everyone with a seat or a round at the table. */
export const playersOf = (state: RouletteState): string[] => [
  ...new Set([
    ...state.seats.filter((id): id is string => id !== null),
    ...Object.keys(state.players),
  ]),
];
