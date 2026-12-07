// What a player sees of a hello table: shared by the game definition, which
// builds it, and the panel, which draws it.
import type { TableViewBase } from "@casino/sdk";
import type { Bet, HelloState } from "./engine";

export interface HelloView extends TableViewBase {
  round: number;
  seats: (string | null)[];
  phase: HelloState["phase"];
  bets: Record<string, Bet>;
  closesAt: number | null;
  resultUntil: number | null;
  lastRoll: number | null;
  lastPayouts: Record<string, number>;
  yourSeat: number;
  minBet: number;
  maxBet: number;
}
