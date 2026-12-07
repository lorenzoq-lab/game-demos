// Sprint Royale's symbols: eight paying symbols in two tiers, and three
// specials. Names and art belong to the panel; the rules know only ids.

export const SYMBOL_IDS = [
  "trophy",
  "stopwatch",
  "medal",
  "shoes",
  "bottle",
  "bib",
  "cap",
  "energy-drink",
  "wild",
  "scatter",
  "bonus",
] as const;

export type SymbolId = (typeof SYMBOL_IDS)[number];

export type SymbolKind = "premium" | "regular" | "special";

export const SYMBOL_KIND: Readonly<Record<SymbolId, SymbolKind>> = {
  trophy: "premium",
  stopwatch: "premium",
  medal: "premium",
  shoes: "premium",
  bottle: "regular",
  bib: "regular",
  cap: "regular",
  "energy-drink": "regular",
  wild: "special",
  scatter: "special",
  bonus: "special",
};

/** Scatter and Bonus never pay on a line. */
export type PayingSymbol = Exclude<SymbolId, "scatter" | "bonus">;

export const isSymbolId = (value: unknown): value is SymbolId =>
  typeof value === "string" &&
  (SYMBOL_IDS as readonly string[]).includes(value);
