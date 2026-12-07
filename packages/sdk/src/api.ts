/**
 * Where the casino's server answers, on the same origin as the page: the game API under API_PATH, the world's
 * WebSocket at WORLD_PATH.
 */
export const API_PATH = "/api";
export const WORLD_PATH = "/world";

/** Shapes exchanged between the browser and the game API. Games are named by their plugin's id. */

export interface SessionResponse {
  playerId: string;
  name: string;
  /** Opaque bearer token for this guest session. */
  token: string;
  balance: number;
}

export interface MeResponse {
  playerId: string;
  name: string;
  balance: number;
}

export interface TableSummary {
  id: string;
  /** The id of the game played there (its plugin's id). */
  game: string;
  seats: number;
  seated: number;
  minBet: number;
  maxBet: number;
}

/** What every game's table view has; each game's own view adds the rest, and `game` tells them apart. */
export interface TableViewBase {
  id: string;
  game: string;
}

export interface TableResponse<V extends TableViewBase = TableViewBase> {
  table: V;
  /** Display names for every seated player, keyed by player id. */
  names: Record<string, string>;
  /** The caller's chip balance, or null when not signed in. */
  balance: number | null;
  /** Increases every time the table changes. */
  version: number;
  /** Epoch ms at which the player to act loses their turn (the game acts for them), or null. */
  turnDeadline: number | null;
  /** The server's clock when it answered (epoch ms), so countdowns can allow for a skewed browser clock. */
  serverTime: number;
}

/**
 * An action at a table. Which fields matter depends on the game and the type: `seat` to sit, `amount` for a bet, a
 * buy-in, a raise or a top-up, and `spot` for where on the layout a bet goes.
 */
export interface ActionRequest {
  type: string;
  seat?: number;
  amount?: number;
  spot?: string;
}

export interface ErrorResponse {
  error: string;
}
