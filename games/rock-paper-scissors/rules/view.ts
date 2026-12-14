// What a player sees of a rock-paper-scissors table: shared by the game
// definition, which builds it, and the panel, which draws it. A card stays
// hidden until its round is revealed: the view says only who has locked in.
import type { TableViewBase } from "@casino/sdk";
import type { Card } from "./cards";
import type { Avatar, RpsState } from "./engine";
import type { EndReason } from "./match";

/** Two sides of a match: side 0 is player 1. */
export type Sides<T> = [T, T];

export type SeatStatus = "idle" | "queued" | "playing" | "challenging";

export interface SeatView {
  playerId: string;
  name: string;
  avatar: Avatar;
  /** The resident AI, which accepts every challenge. */
  ai: boolean;
  status: SeatStatus;
  /** The stake they're waiting for a quick match at, while they wait. */
  stake: number | null;
}

export interface SideView {
  name: string;
  avatar: Avatar;
  /** The AI's side. */
  ai: boolean;
}

export interface RoundView {
  number: number;
  opensAt: number;
  deadline: number;
  /** Who has locked in a card. */
  locked: Sides<boolean>;
  /** The viewer's own card this round, once picked. */
  yourPick: Card | null;
}

export interface RevealView {
  round: number;
  cards: Sides<Card>;
  /** Where the card was picked at random because that side timed out. */
  autoPicked: Sides<boolean>;
  /** null: a tie. */
  loser: number | null;
}

export interface GameView {
  no: number;
  sides: Sides<SideView>;
  /** The viewer's side, or -1 watching. */
  yourSide: number;
  stakes: Sides<number>;
  phase: "in_round" | "ended";
  hearts: Sides<number>;
  heartsMax: number;
  round: RoundView | null;
  lastRound: RevealView | null;
  /** The match's resolved rounds, newest first. */
  history: RevealView[];
  reason: EndReason | null;
  /** Once over: the winning side, or null for a refund. */
  winner: number | null;
  /** Once over: what the viewer got back. */
  yourPayout: number | null;
}

export interface MatchSummary {
  no: number;
  names: Sides<string>;
  hearts: Sides<number>;
}

export interface ChallengeView {
  /** The other player's seat and name. */
  seat: number;
  name: string;
  stake: number;
  hearts: number;
  expiresAt: number;
}

export interface QueueView {
  stake: number;
  waiting: number;
  you: boolean;
}

export interface RockPaperScissorsView extends TableViewBase {
  kind: RpsState["kind"];
  seats: (SeatView | null)[];
  yourSeat: number;
  /** Quick match: each stake's queue. */
  queue: QueueView[];
  /** Lobby: challenges to the viewer, and the viewer's own. */
  incoming: ChallengeView[];
  outgoing: ChallengeView | null;
  /** The viewer's running or last match. */
  yourGame: GameView | null;
  /** The other matches running at the table. */
  others: MatchSummary[];
  aiAvatar: Avatar;
  /** The table's stakes (its tier's); a max of null is no limit. */
  limits: {
    challengeMin: number;
    challengeMax: number | null;
    challengeStep: number;
    heartsMin: number;
    heartsMax: number;
    heartsDefault: number;
    wagerMin: number;
    wagerMax: number | null;
    wagerStep: number;
  };
}
