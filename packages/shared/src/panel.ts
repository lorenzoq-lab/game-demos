// Proposed addition to VCW's SDK: a game's 2D panel, the React UI a table is
// played through. The host (game-demos' page, or VCW's rail and panel) polls
// the table and passes everything in, so the panel knows nothing of routing,
// sessions or skins: it renders the view, styles itself with tokens only, and
// asks for changes through `act`. To move the player to another of its
// game's tables (another stake, another look) it asks the host by the
// table's id, through `openTable`, and the host decides how.
//
// Styling: the host sets the skin's tokens as --skin-<token> and the game's
// own colour slots as --game-<slot> on an element around the panel, so a
// panel writes no colours: it uses token classes and var(--game-<slot>).
import type { ActionRequest, TableViewBase } from "@casino/sdk";

export interface PanelProps<V extends TableViewBase = TableViewBase> {
  /** The table as the server shows it to this player. */
  view: V;
  /** Display names of the players at the table, by player id. */
  names: Readonly<Record<string, string>>;
  /** This player's id, or null before the session starts. */
  playerId: string | null;
  /** This player's chip balance, or null when unknown. */
  balance: number | null;
  /** The server's clock now (epoch ms), allowing for the browser's skew. */
  serverNow: () => number;
  /** Sends an action; resolves once the server has answered. */
  act: (action: ActionRequest) => Promise<void>;
  /** The last refused action's message, or null. */
  error: string | null;
  /** The game's wording, after the skin's overrides; unknown keys show as themselves. */
  t: (key: string, vars?: Readonly<Record<string, string | number>>) => string;
  /** The game's files, resolved for this table's skin. */
  assets: PanelAssets;
  /**
   * Opens another of the game's tables by its id, in that table's own skin,
   * in place of this one. The host ignores an id that isn't one of the
   * game's tables. Absent where the host can't move the player between
   * tables: a panel then keeps them at this one.
   */
  openTable?: (tableId: string) => void;
}

/**
 * A game's files (its asset keys), as the host loads them for this table's
 * skin. A panel names its own keys; a skin may swap one for another, which the
 * host resolves, so a panel never names a skin's files. The host keeps what it
 * downloads in the browser's Cache Storage by SHA-256 where it can.
 */
export interface PanelAssets {
  /**
   * A URL for one of the game's preloaded keys (`GameAssets.preload`), or the
   * key this table's skin uses in its place, once loaded; null until then, if
   * it can't be, or for a key the game doesn't preload.
   */
  file: (key: string) => string | null;
  /**
   * A plain URL for any of the game's asset keys, for video and audio the
   * browser streams and seeks (not kept in Cache Storage). Rejects for a key
   * the game doesn't list.
   */
  url: (key: string) => Promise<string>;
  /** The bytes of any of the game's asset keys. Rejects for a key the game doesn't list. */
  bytes: (key: string) => Promise<ArrayBuffer>;
  /** Why the game's files can't be loaded, or null while all is well. */
  problem: string | null;
}
