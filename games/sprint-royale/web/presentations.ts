// What the reels and the overlay above them show: the live result, or one of
// slots-demo's fixed previews (development builds only, never sent to the
// server). The overlay's wording comes from the game's dictionary.
import { OPENING_REELS } from "../rules/config";
import {
  PRESENTATION_IDS,
  type Cell,
  type LineWin,
  type PresentationId,
} from "../rules/slots";
import type { SymbolId } from "../rules/symbols";

type PresentationBase = {
  id: PresentationId;
  /** A live result rather than a preview. */
  gameplay?: boolean;
  winningLines?: readonly LineWin[];
  win: number;
  reels: readonly (readonly SymbolId[])[];
  highlights: readonly Cell[];
};

export type Presentation =
  | (PresentationBase & { overlay: "none" | "big-win" | "bonus" })
  | (PresentationBase & { overlay: "free-spins"; freeSpins: number });

const winningReels: readonly (readonly SymbolId[])[] = [
  ["trophy", "shoes", "cap"],
  ["stopwatch", "wild", "energy-drink"],
  ["bottle", "shoes", "medal"],
  ["bib", "medal", "stopwatch"],
  ["scatter", "bonus", "shoes"],
];

/** The previews' amounts, in chips (slots-demo's $1.20 and $4.80). */
const previewWin = 120;
const previewBigWin = 480;
const previewFreeSpins = 10;

export const presentations: readonly Presentation[] = [
  { id: "base", win: 0, reels: OPENING_REELS, highlights: [], overlay: "none" },
  {
    id: "winning",
    win: previewWin,
    reels: winningReels,
    highlights: [
      { reel: 0, row: 1 },
      { reel: 1, row: 1 },
      { reel: 2, row: 1 },
    ],
    overlay: "none",
  },
  {
    id: "big-win",
    win: previewBigWin,
    reels: OPENING_REELS,
    highlights: [],
    overlay: "big-win",
  },
  {
    id: "bonus",
    win: 0,
    reels: OPENING_REELS,
    highlights: [],
    overlay: "bonus",
  },
  {
    id: "free-spins",
    win: 0,
    reels: OPENING_REELS,
    highlights: [],
    overlay: "free-spins",
    freeSpins: previewFreeSpins,
  },
];

export const isPresentationId = (
  value: string | null | undefined
): value is PresentationId =>
  value != null && (PRESENTATION_IDS as readonly string[]).includes(value);

export function getPresentation(id: PresentationId): Presentation {
  const found = presentations.find((entry) => entry.id === id);
  if (!found) throw new Error(`Missing presentation: ${id}`);
  return found;
}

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
