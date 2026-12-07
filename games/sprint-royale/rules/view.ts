// What a player sees of a Sprint Royale table: their own machine only, and of
// an open Sprint Finish only the flags already picked (the board stays on the
// server). Shared by the game definition, which builds it, and the panel.
import type { TableViewBase } from "@casino/sdk";
import type {
  BonusPick,
  BonusSession,
  FreeSpins,
  Machine,
  SlotsState,
  Spin,
} from "./engine";
import { GAME_ID, SEATS, seatOf } from "./engine";
import type { SymbolId } from "./symbols";

export interface BonusView {
  /** The qualifying spin's id. */
  id: number;
  bet: number;
  phase: BonusSession["phase"];
  selections: readonly BonusPick[];
  totalWin: number;
}

export interface SlotsView extends TableViewBase {
  /** The viewer's seat, or -1. */
  yourSeat: number;
  /** The first free seat, or -1 when the table is full. */
  freeSeat: number;
  seats: number;
  seated: number;
  /** The grid on show: the last settled result. */
  reels: readonly (readonly SymbolId[])[];
  /** The viewer's spin in play, until it is paid. */
  spin: Spin | null;
  last: Spin | null;
  freeSpins: FreeSpins | null;
  bonus: BonusView | null;
  /** How many Sprint Finish entries wait after the open one. */
  bonusQueue: number;
}

const bonusView = (bonus: Machine["bonus"]): BonusView | null =>
  bonus && {
    id: bonus.entry.id,
    bet: bonus.entry.bet,
    phase: bonus.phase,
    selections: bonus.selections,
    totalWin: bonus.totalWin,
  };

/** Drops the settle deadline: the panel needn't know it. */
const spinView = (spin: Machine["spin"]): Spin | null => {
  if (!spin) return null;
  const { settleBy: _, ...shown } = spin;
  return shown;
};

export function viewOf(state: SlotsState, viewerId: string | null): SlotsView {
  const machine = viewerId ? state.players[viewerId] : undefined;
  return {
    id: state.id,
    game: GAME_ID,
    yourSeat: viewerId ? seatOf(state, viewerId) : -1,
    freeSeat: state.seats.indexOf(null),
    seats: SEATS,
    seated: state.seats.filter((id) => id !== null).length,
    reels: machine?.reels ?? [],
    spin: spinView(machine?.spin ?? null),
    last: machine?.last ?? null,
    freeSpins: machine?.freeSpins ?? null,
    bonus: bonusView(machine?.bonus ?? null),
    bonusQueue: machine?.bonusQueue.length ?? 0,
  };
}
