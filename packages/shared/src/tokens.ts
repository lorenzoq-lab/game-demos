// The design tokens every skin sets and every panel uses: colour, type, shape
// and motion. CSS carries each as --skin-<name>; Tailwind's theme maps its
// utilities to these variables and holds no other colours.

export const COLOR_TOKENS = [
  "bg",
  "surface",
  "surface-raised",
  "text",
  "text-muted",
  "accent",
  "accent-text",
  "border",
  "danger",
  "success",
] as const;

export const OTHER_TOKENS = [
  "font-body",
  "font-display",
  "radius-sm",
  "radius-md",
  "radius-lg",
  "duration-fast",
  "duration-slow",
] as const;

export type ColorToken = (typeof COLOR_TOKENS)[number];
export type OtherToken = (typeof OTHER_TOKENS)[number];
export type TokenName = ColorToken | OtherToken;

export const TOKEN_NAMES: readonly TokenName[] = [
  ...COLOR_TOKENS,
  ...OTHER_TOKENS,
];

export type Tokens = Record<TokenName, string>;

/** The CSS custom property that carries a token. */
export const cssVar = (token: TokenName): string => `--skin-${token}`;

/** Tokens as CSS custom properties, for a style attribute or a rule. */
export function tokensToCss(
  tokens: Partial<Record<TokenName, string>>
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of TOKEN_NAMES) {
    const value = tokens[name];
    if (value !== undefined) out[cssVar(name)] = value;
  }
  return out;
}

/**
 * Text and background pairs that must be readable (WCAG AA, 4.5:1): every
 * colour used as text, on the backgrounds it is used on.
 */
export const CONTRAST_PAIRS: readonly [ColorToken, ColorToken][] = [
  ["text", "bg"],
  ["text", "surface"],
  ["text", "surface-raised"],
  ["text-muted", "bg"],
  ["text-muted", "surface"],
  ["accent-text", "accent"],
  ["accent", "bg"],
  ["accent", "surface"],
  ["danger", "bg"],
  ["danger", "surface"],
  ["success", "bg"],
  ["success", "surface"],
];

export const MIN_CONTRAST = 4.5;

const HEX = /^#[0-9a-f]{6}$/i;

/** True for a colour token value: #rrggbb, so contrast can be checked. */
export const isHexColor = (value: string): boolean => HEX.test(value);

function luminance(hex: string): number {
  const channel = (i: number): number => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** WCAG contrast ratio of two #rrggbb colours, from 1 to 21. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [
    number,
    number,
  ];
  return (hi + 0.05) / (lo + 0.05);
}
