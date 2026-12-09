// What the reels and the overlay above them show for the result on show.
// The overlay's wording comes from the game's dictionary.
import type { Cell, LineWin, PresentationId } from "../rules/slots";
import type { SymbolId } from "../rules/symbols";

type PresentationBase = {
  id: PresentationId;
  winningLines: readonly LineWin[];
  win: number;
  reels: readonly (readonly SymbolId[])[];
  highlights: readonly Cell[];
};

export type Presentation =
  | (PresentationBase & { overlay: "none" | "big-win" | "bonus" })
  | (PresentationBase & { overlay: "free-spins"; freeSpins: number });

/** The overlay each result shows over the reels. */
export const presentationOverlays = {
  base: "none",
  winning: "none",
  "big-win": "big-win",
  bonus: "bonus",
  "free-spins": "free-spins",
} as const satisfies Record<PresentationId, Presentation["overlay"]>;

export type VisualStateId = Exclude<PresentationId, "base">;

export type GameStateText = {
  title?: string;
  subtitle?: string;
  message?: string;
};

type Translate = (
  key: string,
  vars?: Record<string, string | number>
) => string;

/** The overlay's wording for a state, with its amount and count. */
export function gameStateText(
  t: Translate,
  id: VisualStateId,
  values: { amount: number; count?: number }
): GameStateText {
  switch (id) {
    case "winning":
      return { title: t("sprint-royale.state.win") };
    case "big-win":
      return { title: t("sprint-royale.state.bigWin") };
    case "bonus":
      return {
        title: t("sprint-royale.state.bonus"),
        subtitle: t("sprint-royale.state.activated"),
      };
    case "free-spins":
      return {
        title: t("sprint-royale.state.freeSpins"),
        message: values.count === undefined ? "" : String(values.count),
        subtitle: t("sprint-royale.state.activated"),
      };
  }
}
