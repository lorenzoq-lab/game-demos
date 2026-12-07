// The panel's paint: its colours are the skin's colour slots (CSS variables
// the host sets), and the gradients and filters every SVG in the panel shares.
// Nothing here writes a colour.
import type { PanelProps } from "@casino/sdk-additions/panel";
import { PAYS, RED_NUMBERS, type BetSpot } from "../rules/wheel";

/** A colour slot of the skin, for SVG fills and inline styles. */
export const slot = (name: string): string => `var(--game-${name})`;

/** A colour slot mixed with another, `percent` of the first. */
export const mix = (a: string, percent: number, b = "shade"): string =>
  `color-mix(in srgb, ${slot(a)} ${percent}%, ${slot(b)})`;

/** A colour slot at an opacity from 0 to 1. */
export const fadeTo = (name: string, alpha: number): string =>
  `color-mix(in srgb, ${slot(name)} ${Math.round(alpha * 100)}%, transparent)`;

/** Ids of the shared gradients and filters, used as url(#id). */
export const defs = {
  gold: "live-roulette-gold",
  felt: "live-roulette-felt",
  shadow: "live-roulette-shadow",
  glow: "live-roulette-glow",
} as const;

export const url = (id: string): string => `url(#${id})`;

/**
 * The gradients and filters, rendered once in the panel. It must stay laid
 * out (not display:none), or browsers stop resolving the references.
 */
export function SvgDefs() {
  return (
    <svg
      aria-hidden
      width="0"
      height="0"
      className="pointer-events-none absolute"
      focusable="false"
    >
      <defs>
        <linearGradient id={defs.gold} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: slot("gold-bright") }} />
          <stop offset="0.45" style={{ stopColor: slot("gold") }} />
          <stop offset="0.55" style={{ stopColor: slot("gold-deep") }} />
          <stop offset="1" style={{ stopColor: slot("gold") }} />
        </linearGradient>
        <radialGradient id={defs.felt} cx="0.5" cy="0.4" r="0.75">
          <stop offset="0" style={{ stopColor: slot("felt-light") }} />
          <stop offset="0.6" style={{ stopColor: slot("felt") }} />
          <stop offset="1" style={{ stopColor: slot("felt-deep") }} />
        </radialGradient>
        <filter id={defs.shadow} x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow
            dx="0"
            dy="3"
            stdDeviation="3"
            style={{ floodColor: slot("shade"), floodOpacity: 0.45 }}
          />
        </filter>
        <filter id={defs.glow} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
    </svg>
  );
}

type T = PanelProps["t"];

/** A bet's name, e.g. "Split 17 · 20". */
export function betLabel(t: T, spot: BetSpot): string {
  const { numbers } = spot;
  return t(`live-roulette.bet.${spot.kind}`, {
    numbers: numbers.join(" · "),
    from: numbers[0] ?? 0,
    to: numbers[numbers.length - 1] ?? 0,
    index: spot.index ?? 0,
  });
}

/** "Red · Odd · 1–18", or "Zero". */
export function describeResult(t: T, n: number): string {
  if (n === 0) return t("live-roulette.result.zero");
  return [
    RED_NUMBERS.has(n) ? "red" : "black",
    n % 2 ? "odd" : "even",
    n <= 18 ? "low" : "high",
  ]
    .map((part) => t(`live-roulette.result.${part}`))
    .join(" · ");
}

export const formatChips = (n: number): string => n.toLocaleString("en-US");

/** Short form for chip labels: 25, 500, 1K, 2.5K. */
export const compactChips = (n: number): string =>
  n >= 1000 ? `${+(n / 1000).toFixed(1)}K` : String(n);

/** "Split 17 · 20 · pays 17 to 1 · 25 on it", or the hint. */
export function betCaption(t: T, spot: BetSpot | null, onIt = 0): string {
  if (!spot) return t("live-roulette.board.hint");
  const vars = { bet: betLabel(t, spot), pays: PAYS[spot.kind] };
  return onIt
    ? t("live-roulette.board.captionOn", { ...vars, amount: formatChips(onIt) })
    : t("live-roulette.board.caption", vars);
}
