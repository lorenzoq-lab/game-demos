"use client";
// Elements Duel's frames, buttons, chips and sky, drawn in CSS after the
// design mockup so they stay sharp at any size and on any screen. Every
// colour is one of the skin's slots (skins/default.ts), read through its
// --game-<slot> variable; the pictures on top are the game's files (art.tsx).
import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import type { ArtUrl } from "./art";

/** A colour slot's CSS variable. */
const c = (slot: string): string => `var(--game-${slot})`;

/** A colour slot, `pct` percent opaque. */
const mix = (slot: string, pct: number): string =>
  `color-mix(in srgb, ${c(slot)} ${pct}%, transparent)`;

/** The gold rim every frame wears, with its dark outer line and shadow. */
const rimShadow = (lift = 0): string =>
  [
    `0 0 0 2px ${c("rim-deep")}`,
    lift ? `0 ${lift}px 0 2px ${c("rim-deep")}` : null,
    `0 ${lift + 6}px 14px ${mix("ink", 45)}`,
  ]
    .filter(Boolean)
    .join(", ");

/** Burnished gold: bright on top, deeper below, as on the design's rims. */
const GOLD = `linear-gradient(180deg, ${c("rim-light")}, ${c("rim")} 45%, ${c("rim-low")})`;

/**
 * A fill (one or more background layers) inside a gold rim `width` pixels
 * wide: the fill paints the padding box, the gold the border under it, so
 * the rim keeps its gradient round the corners.
 */
function rimmed(fill: string[], width: number): CSSProperties {
  return {
    background: [
      ...fill.map((layer) => `${layer} padding-box`),
      `${GOLD} border-box`,
    ].join(", "),
    border: `${width}px solid transparent`,
  };
}

/** A board: deep purple, a gold rim and a thin gold line inside it. */
export function panel(): CSSProperties {
  return {
    ...rimmed(
      [`linear-gradient(180deg, ${mix("panel-hi", 95)}, ${mix("panel", 96)})`],
      3
    ),
    boxShadow: `${rimShadow()}, inset 0 0 0 4px ${c("panel")}, inset 0 0 0 6px ${mix("rim", 60)}`,
  };
}

/** A row inside a board. */
export function row(): CSSProperties {
  return {
    background: mix("row", 90),
    boxShadow: `inset 0 2px 4px ${mix("ink", 45)}`,
  };
}

export type Tint = "fire" | "water" | "grass" | "magenta";

/** A glossy button or card face in one of the design's colours. */
export function gem(tint: Tint, { lift = 6 } = {}): CSSProperties {
  return {
    ...rimmed(
      [
        `radial-gradient(120% 60% at 50% 0%, ${mix("shine", 45)}, transparent 62%)`,
        `radial-gradient(90% 70% at 50% 100%, ${mix(`${tint}-deep`, 90)}, transparent 70%)`,
        `linear-gradient(180deg, ${c(tint)}, ${c(`${tint}-deep`)})`,
      ],
      4
    ),
    boxShadow: `${rimShadow(lift)}, inset 0 -5px 0 ${mix("ink", 18)}, inset 0 3px 0 ${mix("shine", 55)}`,
  };
}

/** A card: its element's colour glowing from the middle, or face down. */
export function card(tint: Tint | null): CSSProperties {
  const [mid, edge] = tint ? [tint, `${tint}-deep`] : ["panel-hi", "panel"];
  return {
    ...rimmed(
      [`radial-gradient(circle at 50% 45%, ${c(mid)}, ${c(edge)} 80%)`],
      4
    ),
    boxShadow: `${rimShadow()}, inset 0 0 0 5px ${mix("ink", 30)}, inset 0 0 0 7px ${mix("rim", 55)}, inset 0 0 24px ${mix("ink", 45)}`,
  };
}

/** A round's outcome pill: win, tie or lose. */
export function pill(outcome: "win" | "tie" | "lose"): CSSProperties {
  const tint = { win: "grass", tie: "tie", lose: "fire" }[outcome];
  return {
    background: `linear-gradient(180deg, ${c(tint)}, ${c(`${tint}-deep`)})`,
    boxShadow: `0 0 0 2px ${c("ink")}, inset 0 2px 0 ${mix("shine", 35)}, inset 0 -3px 0 ${mix("ink", 25)}`,
  };
}

/** The sunken well the bet amount sits in. */
export function well(): CSSProperties {
  return {
    background: c("ink"),
    boxShadow: `inset 0 3px 6px ${mix("ink", 80)}, 0 0 0 2px ${mix("rim", 35)}`,
  };
}

/** The chips' colours, in order, and the ink their figures are written in. */
export const CHIP_TINTS: readonly { tint: string; dark: boolean }[] = [
  { tint: "fire-deep", dark: false },
  { tint: "water-deep", dark: false },
  { tint: "grass-deep", dark: false },
  { tint: "rim", dark: true },
  { tint: "coal", dark: false },
];

/** A casino chip: striped edge, a dashed ring and a plain middle. */
export function chip(tint: string): CSSProperties {
  return {
    background: [
      `radial-gradient(circle closest-side, ${c(tint)} 0 66%, ${c("shine")} 67% 71%, transparent 72%)`,
      `repeating-conic-gradient(${c(tint)} 0 30deg, ${c("shine")} 30deg 45deg)`,
    ].join(", "),
    boxShadow: `0 0 0 2px ${c("ink")}, inset 0 0 0 3px ${mix("ink", 30)}, 0 4px 6px ${mix("ink", 45)}`,
  };
}

/** The ribbons' six-sided shape, its points one `em` deep. */
const HEX =
  "polygon(0.9em 0, calc(100% - 0.9em) 0, 100% 50%, calc(100% - 0.9em) 100%, 0.9em 100%, 0 50%)";

/** A ribbon: a gold-rimmed banner with pointed ends, for names and the round's line. */
export function Ribbon({
  children,
  className = "",
  ...rest
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  return (
    <div
      className={`relative isolate flex items-center justify-center px-[1.2em] drop-shadow-[0_4px_6px_var(--game-ink)] ${className}`}
      {...rest}
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 -z-10"
        style={{ clipPath: HEX, background: c("rim-deep") }}
      />
      <span
        aria-hidden="true"
        className="absolute inset-[2px] -z-10"
        style={{ clipPath: HEX, background: GOLD }}
      />
      <span
        aria-hidden="true"
        className="absolute inset-[5px] -z-10"
        style={{
          clipPath: HEX,
          background: `linear-gradient(180deg, ${c("panel-hi")}, ${c("panel")})`,
        }}
      />
      {children}
    </div>
  );
}

/** A thin gold rule with a diamond in the middle, under a board's title. */
export function Rule() {
  return (
    <div
      aria-hidden="true"
      className="relative mx-auto h-3 w-4/5"
      style={{
        background: `linear-gradient(90deg, transparent, ${c("rim")} 15%, ${c("rim")} 85%, transparent) center / 100% 2px no-repeat`,
      }}
    >
      <span
        className="absolute top-1/2 left-1/2 size-2.5 -translate-1/2 rotate-45"
        style={{
          background: c("rim"),
          boxShadow: `0 0 0 1px ${c("rim-deep")}`,
        }}
      />
    </div>
  );
}

/**
 * The scene: the design's twilight sky, drawn, with its blossom branches,
 * lanterns and bridge in the corners (cut from the design, faded at their
 * inner edges). Corners sit behind the content and catch no clicks.
 */
export function Scene({
  art,
  children,
  testId,
}: {
  art: ArtUrl;
  children: ReactNode;
  testId: string;
}) {
  const corner = (
    name: "cornerTop" | "cornerBottom" | "cornerBottomRight",
    className: string
  ) => {
    const url = art(name);
    return url ? (
      // eslint-disable-next-line @next/next/no-img-element -- the host hands out cached object URLs
      <img
        src={url}
        alt=""
        aria-hidden="true"
        draggable={false}
        className={`pointer-events-none absolute -z-10 select-none ${className}`}
      />
    ) : null;
  };
  return (
    <section
      className="relative isolate min-h-dvh w-full overflow-hidden font-body text-text"
      style={{
        background: [
          `radial-gradient(50% 36% at 50% 40%, ${mix("sky-glow", 90)}, transparent 72%)`,
          `radial-gradient(45% 55% at 0% 45%, ${mix("sky-mid", 85)}, transparent 70%)`,
          `radial-gradient(45% 55% at 100% 45%, ${mix("sky-mid", 85)}, transparent 70%)`,
          `linear-gradient(180deg, ${c("sky-top")} 0%, ${c("sky-mid")} 45%, ${c("sky-low")} 75%, ${c("sky-bottom")} 100%)`,
        ].join(", "),
      }}
      data-testid={testId}
    >
      {corner("cornerTop", "top-0 right-0 w-[min(40%,34rem)]")}
      {corner("cornerTop", "top-0 left-0 w-[min(40%,34rem)] -scale-x-100")}
      {corner("cornerBottom", "bottom-0 left-0 w-[min(30%,28rem)]")}
      {corner("cornerBottomRight", "right-0 bottom-0 w-[min(30%,28rem)]")}
      {children}
    </section>
  );
}
