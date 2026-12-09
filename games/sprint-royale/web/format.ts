// Amounts as the panel shows them: whole chips with thousands separators (a
// slots-demo cent is a chip). The bet field takes whole chips only.
import { RULES } from "../rules/config";
import { isValidBet } from "../rules/slots";

export const formatChips = (chips: number): string =>
  Math.round(chips).toLocaleString("en-US");

/** The bet field's text as chips, or null when it isn't a whole number. */
function wholeChips(text: string): number | null {
  const value = text.trim().replaceAll(",", "");
  if (!/^\d+$/.test(value)) return null;
  const chips = Number(value);
  return Number.isSafeInteger(chips) ? chips : null;
}

/** A valid Total Bet typed in the field, or null. */
export function parseBetInput(text: string): number | null {
  const chips = wholeChips(text);
  return chips !== null && isValidBet(chips) ? chips : null;
}

/**
 * The bet a confirmed (or abandoned) edit settles on: negative amounts become
 * the minimum, others are clamped to the range, anything else keeps `fallback`.
 * Typing is never rewritten; this runs on Enter and on blur.
 */
export function normalizeBetInput(text: string, fallback: number): number {
  const trimmed = text.trim().replaceAll(",", "");
  if (/^-\d+(?:\.\d*)?$/.test(trimmed)) return RULES.minimumBet;
  const decimal = /^\d+(?:\.\d*)?$/.test(trimmed)
    ? Math.round(Number(trimmed))
    : null;
  const chips = wholeChips(trimmed) ?? decimal;
  if (chips === null || !Number.isSafeInteger(chips)) return fallback;
  return Math.max(RULES.minimumBet, Math.min(RULES.maximumBet, chips));
}

/** The bet the next paid spin would take: NaN while the field is invalid. */
export const pendingBet = (bet: number, draft: string | null): number =>
  draft === null ? bet : (parseBetInput(draft) ?? NaN);

export type AmountTextFit = {
  /** Available text width in the composition's fixed design coordinates. */
  width: number;
  maxSize: number;
};

/**
 * slots-demo's conservative Arial-bold glyph budget: a type size for the
 * formatted amount with no measuring after render. Every amount is shown
 * exactly; a longer one gets smaller type.
 */
export function fitAmountText(amount: number, fit: AmountTextFit) {
  const text = formatChips(Number.isFinite(amount) ? Math.max(0, amount) : 0);
  const emWidth = [...text].reduce(
    (sum, character) => sum + (character === "," ? 0.38 : 0.72),
    0
  );
  return { text, size: Math.min(fit.maxSize, fit.width / emWidth) };
}
