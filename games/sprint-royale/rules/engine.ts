// Sprint Royale's table rules, pure. Each seated player has a machine of
// their own: a paid spin takes the Total Bet and draws the grid at once; the
// win is paid when the player's reels stop (their panel sends settle) or, at
// the latest, when the settle deadline passes. Free Spins, retriggers and the
// Sprint Finish bonus queue follow slots-demo's controller. Leaving settles
// everything the player is owed, so the service can always stand up an absent
// player. No clock or randomness of its own.
import {
  wholeChips,
  type ChipEvent,
  type EngineResult,
  type Rng,
} from "@casino/sdk";
import { BONUS, OPENING_REELS, RULES } from "./config";
import {
  bonusAward,
  drawResult,
  evaluateWins,
  isValidBet,
  lineWinPresentation,
  shuffleBonusBoard,
  type BonusBoard,
  type Outcome,
  type ReelResult,
} from "./slots";
import type { SymbolId } from "./symbols";

export const GAME_ID = "sprint-royale";
export const SEATS = 6;
/**
 * A spin is paid when the player's reels stop, or at the latest this long
 * after it starts: the slowest reels take about 2 s, plus loading.
 */
export const SETTLE_BY_MS = 30_000;
/** Most steps leave takes to settle a player's features (a guard only). */
const MAX_LEAVE_STEPS = 10_000;

export type SpinKind = "paid" | "free";

export interface Spin {
  /** The spin's number at this table: the ledger reference's suffix. */
  id: number;
  kind: SpinKind;
  /** The Total Bet it was played at (a Free Spin's is the locked bet). */
  bet: number;
  result: ReelResult;
  outcome: Outcome;
}

export interface PendingSpin extends Spin {
  /** When the spin is paid if the player's panel hasn't settled it. */
  settleBy: number;
}

export interface FreeSpins {
  /** The triggering spin's id. */
  id: number;
  phase: "trigger" | "active" | "retrigger" | "completed";
  remaining: number;
  /** Free Spins awarded in all, played ones included: at most the cap. */
  totalAwarded: number;
  played: number;
  /** The triggering spin's Total Bet, locked for the feature. */
  bet: number;
  /** The feature's winnings (the triggering spin's own win excluded). */
  totalWin: number;
}

/** A Sprint Finish entry; its board stays on the server until picked. */
export interface BonusEntry {
  /** The qualifying spin's id. */
  id: number;
  bet: number;
  board: BonusBoard;
}

export interface BonusPick {
  index: number;
  multiplier: number;
  amount: number;
}

export interface BonusSession {
  entry: BonusEntry;
  phase: "selecting" | "completed";
  selections: readonly BonusPick[];
  totalWin: number;
}

/** One seated player's machine. */
export interface Machine {
  /** The grid on show: the last settled result. */
  reels: readonly (readonly SymbolId[])[];
  spin: PendingSpin | null;
  /** The last settled spin. */
  last: Spin | null;
  freeSpins: FreeSpins | null;
  bonus: BonusSession | null;
  /** Sprint Finish entries waiting their turn, oldest first. */
  bonusQueue: readonly BonusEntry[];
}

export interface SlotsState {
  id: string;
  /** The next spin id to hand out. */
  nextSpin: number;
  /** The spin the last chip movement belonged to (the ledger reference). */
  ref: number;
  seats: (string | null)[];
  players: Record<string, Machine>;
}

export type SlotsAction =
  | { type: "sit"; playerId: string; seat: number }
  | { type: "leave"; playerId: string }
  | { type: "spin"; playerId: string; amount?: number }
  | { type: "settle"; playerId: string }
  | { type: "pick"; playerId: string; spot: string }
  | { type: "continue"; playerId: string };

export function createState(id: string): SlotsState {
  return {
    id,
    nextSpin: 1,
    ref: 0,
    seats: Array.from({ length: SEATS }, () => null),
    players: {},
  };
}

export const seatOf = (state: SlotsState, playerId: string): number =>
  state.seats.indexOf(playerId);

const newMachine = (): Machine => ({
  reels: OPENING_REELS,
  spin: null,
  last: null,
  freeSpins: null,
  bonus: null,
  bonusQueue: [],
});

const refuse = (error: string): EngineResult<SlotsState> => ({
  ok: false,
  error,
});

const ok = (
  state: SlotsState,
  events: ChipEvent[] = []
): EngineResult<SlotsState> => ({ ok: true, state, events });

const paid = (playerId: string, amount: number, reason: string): ChipEvent[] =>
  amount > 0 ? [{ type: "chipsPaid", playerId, amount, reason }] : [];

const withMachine = (
  state: SlotsState,
  playerId: string,
  machine: Machine,
  ref = state.ref
): SlotsState => ({
  ...state,
  ref,
  players: { ...state.players, [playerId]: machine },
});

/** Opens the oldest queued Sprint Finish, when nothing else is in play. */
function nextBonus(machine: Machine): Machine {
  if (machine.freeSpins || machine.bonus || machine.bonusQueue.length === 0)
    return machine;
  const [entry, ...rest] = machine.bonusQueue;
  return {
    ...machine,
    bonus: { entry: entry!, phase: "selecting", selections: [], totalWin: 0 },
    bonusQueue: rest,
  };
}

/** Free Spins a retrigger adds to a feature that has awarded `awarded`. */
export const retriggerAward = (awarded: number): number =>
  Math.min(
    RULES.freeSpinRetriggerCount,
    Math.max(0, RULES.maxFreeSpinsPerFeature - awarded)
  );

/**
 * Draws a spin: its grid and outcome, ready to settle. A Free Spin passes the
 * feature's `awarded` so far: its Scatters add the retrigger count, up to the
 * cap; at the cap they add none, and the spin shows its line wins instead.
 */
function draw(
  rng: Rng,
  id: number,
  kind: SpinKind,
  bet: number,
  now: number,
  awarded = 0
): PendingSpin {
  const result = drawResult(rng);
  let outcome = evaluateWins(result, bet);
  if (kind === "free" && outcome.freeSpinsActivated) {
    const added = retriggerAward(awarded);
    outcome = {
      ...outcome,
      freeSpinCount: added,
      presentationId:
        added === 0 && outcome.presentationId === "free-spins"
          ? lineWinPresentation(outcome.totalWin, bet)
          : outcome.presentationId,
    };
  }
  return { id, kind, bet, result, outcome, settleBy: now + SETTLE_BY_MS };
}

/** Pays a machine's pending spin; its features and bonus entry follow. */
function settleSpin(
  machine: Machine,
  rng: Rng
): { machine: Machine; win: number; ref: number } | null {
  const spin = machine.spin;
  if (!spin) return null;
  const { settleBy: _, ...settled } = spin;
  const { outcome } = spin;
  let freeSpins = machine.freeSpins;
  if (spin.kind === "free" && freeSpins) {
    const added = outcome.freeSpinsActivated ? outcome.freeSpinCount : 0;
    const remaining = freeSpins.remaining + added;
    freeSpins = {
      ...freeSpins,
      remaining,
      totalAwarded: freeSpins.totalAwarded + added,
      played: freeSpins.played + 1,
      totalWin: freeSpins.totalWin + outcome.totalWin,
      phase: remaining === 0 ? "completed" : added > 0 ? "retrigger" : "active",
    };
  } else if (outcome.freeSpinsActivated) {
    freeSpins = {
      id: spin.id,
      phase: "trigger",
      remaining: outcome.freeSpinCount,
      totalAwarded: outcome.freeSpinCount,
      played: 0,
      bet: spin.bet,
      totalWin: 0,
    };
  }
  // One entry per qualifying spin, its board drawn once, here.
  const bonusQueue = outcome.bonusActivated
    ? [
        ...machine.bonusQueue,
        { id: spin.id, bet: spin.bet, board: shuffleBonusBoard(rng) },
      ]
    : machine.bonusQueue;
  return {
    machine: nextBonus({
      ...machine,
      reels: spin.result,
      spin: null,
      last: settled,
      freeSpins,
      bonusQueue,
    }),
    win: outcome.totalWin,
    ref: spin.id,
  };
}

/** Picks a flag of the open Sprint Finish. */
function pickFlag(
  machine: Machine,
  index: number
): { machine: Machine; win: number } | string {
  const bonus = machine.bonus;
  if (!bonus) return "no Sprint Finish to play";
  if (bonus.phase !== "selecting") return "every flag is picked";
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= bonus.entry.board.length
  )
    return "no such flag";
  if (bonus.selections.some((s) => s.index === index))
    return "that flag is already picked";
  const multiplier = bonus.entry.board[index]!;
  const amount = bonusAward(bonus.entry.bet, multiplier);
  const selections = [...bonus.selections, { index, multiplier, amount }];
  return {
    machine: {
      ...machine,
      bonus: {
        ...bonus,
        selections,
        totalWin: bonus.totalWin + amount,
        phase:
          selections.length === BONUS.selections ? "completed" : "selecting",
      },
    },
    win: amount,
  };
}

/** Closes a finished Sprint Finish or Free Spins summary, then the next bonus. */
function continueOn(machine: Machine): Machine | null {
  if (machine.bonus?.phase === "completed")
    return nextBonus({ ...machine, bonus: null });
  if (machine.freeSpins?.phase === "completed")
    return nextBonus({ ...machine, freeSpins: null });
  return null;
}

/**
 * Plays out everything a leaving player is owed: the pending spin, the
 * remaining Free Spins, and every Sprint Finish (the first free flags).
 */
function settleAll(
  state: SlotsState,
  machine: Machine,
  rng: Rng,
  now: number
): { state: SlotsState; machine: Machine; win: number } {
  let win = 0;
  let next = state.nextSpin;
  let ref = state.ref;
  for (let step = 0; step < MAX_LEAVE_STEPS; step += 1) {
    const settled = settleSpin(machine, rng);
    if (settled) {
      machine = settled.machine;
      win += settled.win;
      ref = settled.ref;
      continue;
    }
    if (machine.bonus?.phase === "selecting") {
      const index = machine.bonus.entry.board.findIndex(
        (_, i) => !machine.bonus!.selections.some((s) => s.index === i)
      );
      const picked = pickFlag(machine, index);
      if (typeof picked === "string") break;
      machine = picked.machine;
      win += picked.win;
      continue;
    }
    const fs = machine.freeSpins;
    if (!machine.bonus && fs && fs.phase !== "completed" && fs.remaining > 0) {
      machine = {
        ...machine,
        freeSpins: { ...fs, remaining: fs.remaining - 1, phase: "active" },
        spin: draw(rng, next, "free", fs.bet, now, fs.totalAwarded),
      };
      next += 1;
      continue;
    }
    const moved = continueOn(machine);
    if (moved) {
      machine = moved;
      continue;
    }
    break;
  }
  return { state: { ...state, nextSpin: next, ref }, machine, win };
}

export function applyAction(
  state: SlotsState,
  action: SlotsAction,
  rng: Rng,
  now: number
): EngineResult<SlotsState> {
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
    return ok({
      ...state,
      seats,
      players: { ...state.players, [playerId]: newMachine() },
    });
  }

  const machine = state.players[playerId];
  if (seat === -1 || !machine) return refuse("sit down first");

  switch (action.type) {
    case "leave": {
      const done = settleAll(state, machine, rng, now);
      const seats = done.state.seats.slice();
      seats[seat] = null;
      const { [playerId]: _, ...players } = done.state.players;
      return ok(
        { ...done.state, seats, players },
        paid(playerId, done.win, "win")
      );
    }
    case "settle": {
      // Already paid (the deadline came first): nothing to do.
      const settled = settleSpin(machine, rng);
      if (!settled) return ok(state);
      return ok(
        withMachine(state, playerId, settled.machine, settled.ref),
        paid(playerId, settled.win, "win")
      );
    }
    case "pick": {
      if (machine.spin) return refuse("the reels are still spinning");
      const picked = pickFlag(machine, Number(action.spot));
      if (typeof picked === "string") return refuse(picked);
      return ok(
        withMachine(state, playerId, picked.machine, machine.bonus!.entry.id),
        paid(playerId, picked.win, "bonus")
      );
    }
    case "continue": {
      if (machine.spin) return refuse("the reels are still spinning");
      const moved = continueOn(machine);
      if (!moved) return refuse("nothing to continue");
      return ok(withMachine(state, playerId, moved));
    }
    case "spin": {
      if (machine.spin) return refuse("the reels are still spinning");
      if (machine.bonus) return refuse("finish Sprint Finish first");
      const id = state.nextSpin;
      const fs = machine.freeSpins;
      // Entries won before or during Free Spins wait for them to end.
      if (!fs && machine.bonusQueue.length > 0)
        return refuse("finish Sprint Finish first");
      if (fs) {
        if (fs.phase === "completed" || fs.remaining <= 0)
          return refuse("the Free Spins are over");
        // A Free Spin: the locked bet, nothing taken.
        return ok({
          ...withMachine(
            state,
            playerId,
            {
              ...machine,
              freeSpins: {
                ...fs,
                remaining: fs.remaining - 1,
                phase: "active",
              },
              spin: draw(rng, id, "free", fs.bet, now, fs.totalAwarded),
            },
            id
          ),
          nextSpin: id + 1,
        });
      }
      const bet = action.amount;
      if (bet === undefined || !wholeChips(bet) || !isValidBet(bet))
        return refuse(
          `the Total Bet is a whole number of chips from ${RULES.minimumBet}`
        );
      return ok(
        {
          ...withMachine(
            state,
            playerId,
            { ...machine, spin: draw(rng, id, "paid", bet, now) },
            id
          ),
          nextSpin: id + 1,
        },
        [{ type: "chipsCommitted", playerId, amount: bet, reason: "bet" }]
      );
    }
  }
}

/** The step due at `now`: pays the earliest spin past its deadline. */
export function tickState(
  state: SlotsState,
  rng: Rng,
  now: number
): { state: SlotsState; events: ChipEvent[] } | null {
  let due: [string, number] | null = null;
  for (const [playerId, machine] of Object.entries(state.players)) {
    const by = machine.spin?.settleBy;
    if (by !== undefined && now >= by && (!due || by < due[1]))
      due = [playerId, by];
  }
  if (!due) return null;
  const settled = settleSpin(state.players[due[0]]!, rng)!;
  return {
    state: withMachine(state, due[0], settled.machine, settled.ref),
    events: paid(due[0], settled.win, "win"),
  };
}

/** Everyone with a seat or a machine at the table. */
export const playersOf = (state: SlotsState): string[] => [
  ...new Set([
    ...state.seats.filter((id): id is string => id !== null),
    ...Object.keys(state.players),
  ]),
];
