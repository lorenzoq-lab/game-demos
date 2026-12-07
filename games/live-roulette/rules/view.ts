// What a player sees of a live-roulette table: their own round only. Shared
// by the game definition, which builds it, and the panel, which draws it.
import type { TableViewBase } from "@casino/sdk";
import type { Bets } from "./wheel";
import type { PlayerRound, Spin } from "./engine";

export interface RouletteView extends TableViewBase {
  /** The viewer's seat, or -1. */
  yourSeat: number;
  /** The first free seat, or -1 when the table is full. */
  freeSeat: number;
  seats: number;
  seated: number;
  /** The viewer's chips on the layout. */
  bets: Bets;
  /** How many chips they put down, in order (undo takes the last). */
  placed: number;
  /** The viewer's spin in play, until it is paid. */
  spin: Spin | null;
  last: PlayerRound["last"];
  history: number[];
  chipValues: readonly number[];
  maxStake: number;
}
