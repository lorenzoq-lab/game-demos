"use client";
// Bato Bato Pick's materials, drawn in CSS after the design so they stay sharp
// at any size: smoked liquid glass in steel bevels, obsidian plaques cut at
// the corners with the designer's ember cracks, steel ribbons, glossy outcome
// badges, embossed chips, bronze-ringed domes and the glow in the Place Bet's
// onyx, over the designer's moonlit village. Every colour is one of the
// skin's slots (skins/default.ts), read through its --game-<slot> variable;
// the pictures are the game's files (art.tsx).
import {
  useEffect,
  useRef,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import type { ArtName } from "../assets/files";
import type { Tier } from "../rules/tables";
import { GLOW_SLOTS } from "../skins/glows";
import { Art, type ArtUrl } from "./art";

/** A colour slot's CSS variable. */
export const c = (slot: string): string => `var(--game-${slot})`;

/** A colour slot, `pct` percent opaque. */
export const mix = (slot: string, pct: number): string =>
  `color-mix(in srgb, ${c(slot)} ${pct}%, transparent)`;

/** Polished steel, bright on top: the bevels of the frames. */
const STEEL = `linear-gradient(180deg, ${c("steel-light")} 0%, ${c("steel")} 24%, ${c("steel-low")} 62%, ${c("steel-deep")} 100%)`;

/** Burnished gold: lit frames, bezels and knots. */
const GOLD = `linear-gradient(180deg, ${c("gold-light")} 0%, ${c("gold")} 45%, ${c("gold-low")} 100%)`;

/** Bronze: the domes' rings. */
const BRONZE = `linear-gradient(180deg, ${c("gold-light")} 0%, ${c("bronze")} 38%, ${c("gold-deep")} 100%)`;

/**
 * Obsidian glass's base coat: the obsidian's mottling over a smoked,
 * see-through dark, under what glows inside the glass. The night shows
 * faintly through it.
 */
const OBSIDIAN_GLASS_BASE = [
  `radial-gradient(40% 60% at 18% 70%, ${mix("stone-hi", 35)}, transparent 70%)`,
  `radial-gradient(35% 55% at 82% 35%, ${mix("stone-hi", 28)}, transparent 70%)`,
  `linear-gradient(180deg, ${mix("stone-hi", 56)} 0%, ${mix("stone", 60)} 55%, ${mix("ink", 66)} 100%)`,
].join(", ");

/**
 * The obsidian glass's second coat: a dark gradient, darker towards the foot,
 * laid over what glows inside the glass (the plaque's ember cracks), so it
 * glows from within. Over the base it is as dark as one coat of the glass
 * was: 72% at the top, 76% in the middle, 84% at the foot.
 */
const OBSIDIAN_GLASS_DARK = `linear-gradient(180deg, ${mix("ink", 36)} 0%, ${mix("ink", 40)} 55%, ${mix("ink", 52)} 100%)`;

/**
 * A slight reflection on the glass's face, as in the design: a soft glare in
 * its top left corner, about a fifth of the way across and a third of the way
 * down, gone by a quarter of the way across and half way down.
 */
const GLASS_REFLECTION = `radial-gradient(22% 45% at 6% 5%, ${mix("shine", 24)}, ${mix("shine", 18)} 50%, transparent)`;

/** The ribbon's stone as glass: its sheen over a slightly see-through dark. */
const RIBBON_GLASS = [
  `linear-gradient(180deg, ${mix("shine", 14)} 0%, transparent 45%)`,
  `linear-gradient(180deg, ${mix("stone-hi", 72)}, ${mix("stone", 76)} 60%, ${mix("ink", 84)})`,
].join(", ");

/**
 * The bet bar's stone as glass: its sheen over a slightly see-through dark,
 * as clear as the ribbon's (72% at the top to 84% at the foot).
 */
const SLATE_GLASS = [
  `linear-gradient(180deg, ${mix("shine", 11)} 0%, transparent 42%)`,
  `linear-gradient(180deg, ${mix("stone-hi", 72)} 0%, ${mix("stone", 76)} 55%, ${mix("ink", 84)} 100%)`,
].join(", ");

/** The glass's blur behind a cut shape: light, so the night stays legible. */
const GLASS_BLUR: CSSProperties = {
  backdropFilter: "blur(5px) saturate(150%)",
  WebkitBackdropFilter: "blur(5px) saturate(150%)",
};

/**
 * Molten amber, white-hot in the middle and charred at the edges: what the
 * Place Bet shows until the designer's onyx has loaded.
 */
const MOLTEN = [
  `linear-gradient(180deg, ${mix("ember-hot", 38)} 0%, transparent 30%, transparent 78%, ${mix("molten-deep", 60)} 100%)`,
  `radial-gradient(farthest-side at 50% 52%, ${c("ember-hot")} 0%, ${c("ember")} 34%, ${c("molten")} 58%, ${c("ember-deep")} 86%, ${c("molten-deep")} 100%)`,
].join(", ");

/**
 * The light inside the Place Bet's onyx, after the design, laid over the
 * designer's stone in this order: a golden glow in its upper middle, a fiery
 * orange low in the middle, and a hot core behind the lettering (these two
 * make its veins glow), then the charred dark of its ends. Matched to the
 * design's colours: golden over the lettering, orange under it, dark brown
 * at the ends.
 */
const ONYX_LIGHT: readonly {
  paint: string;
  blend: CSSProperties["mixBlendMode"];
}[] = [
  {
    paint: `radial-gradient(48% 60% at 50% 32%, ${c("molten")} 0%, ${mix("molten", 65)} 45%, transparent 80%)`,
    blend: "screen",
  },
  {
    paint: `radial-gradient(50% 65% at 50% 78%, ${mix("ember", 55)}, transparent 85%)`,
    blend: "overlay",
  },
  {
    paint: `radial-gradient(46% 62% at 50% 45%, ${mix("ember-hot", 45)}, transparent)`,
    blend: "overlay",
  },
  {
    paint: `radial-gradient(52% 90% at 50% 45%, transparent 40%, ${mix("ink", 55)} 100%)`,
    blend: "normal",
  },
];

/** The glowing line round the onyx's edge: the frame's lip casting light on it. */
const ONYX_RIM = `drop-shadow(0 0 1px ${c("ember-hot")}) drop-shadow(0 0 5px ${c("ember")})`;

/**
 * A ring `width` pixels wide painted with `paint`, following the box's
 * rounded corners (a mask cuts the middle out, so glass under it stays
 * see-through).
 */
function ring(paint: string, width: number): CSSProperties {
  const solid = `linear-gradient(${c("ink")} 0 0)`;
  return {
    padding: width,
    background: paint,
    WebkitMask: `${solid} content-box, ${solid}`,
    WebkitMaskComposite: "xor",
    mask: `${solid} content-box exclude, ${solid}`,
  };
}

/**
 * Clear liquid glass: the night shows through it, lightly smoked and only
 * softly blurred, with a sheen across the top and soft, light-catching edges
 * (an inner rim of light rather than a hard outline). Lit, it glows gold from
 * inside, as the design's selected card does. `opacity` is how smoky the box
 * is; the tint is a share of it, so boxes that carry text stay darker.
 */
export function glass(lit = false, opacity = 74): CSSProperties {
  const tint = Math.round(opacity * 0.62);
  return {
    background: [
      `linear-gradient(180deg, ${mix("shine", 12)} 0%, ${mix("shine", 4)} 18%, transparent 40%)`,
      `linear-gradient(180deg, ${mix("glass-hi", tint - 4)} 0%, ${mix("glass", tint)} 46%, ${mix("glass", tint + 8)} 100%)`,
    ].join(", "),
    backdropFilter: "blur(5px) saturate(160%)",
    WebkitBackdropFilter: "blur(5px) saturate(160%)",
    boxShadow: [
      lit ? `0 0 26px ${mix("gold", 55)}` : null,
      `0 14px 30px ${mix("ink", 45)}`,
      `inset 0 1px 2px ${mix("shine", 30)}`,
      `inset 0 -1px 2px ${mix("shine", 10)}`,
      `inset 0 0 0 1px ${mix("shine", 8)}`,
      `inset 0 0 12px ${mix("shine", 7)}`,
      lit
        ? `inset 0 0 22px ${mix("gold", 32)}`
        : `inset 0 0 24px ${mix("ink", 30)}`,
    ]
      .filter(Boolean)
      .join(", "),
  };
}

/**
 * The steel (or, lit, gold) bevel round a glass box: an overlay span. The
 * steel is faint and a touch soft, so the glass's edge reads as glass.
 */
export function Bevel({ lit = false }: { lit?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 rounded-[inherit]"
      style={{
        ...ring(lit ? GOLD : STEEL, lit ? 2.5 : 1.5),
        ...(lit ? {} : { opacity: 0.6, filter: "blur(0.4px)" }),
      }}
    />
  );
}

/** The bronze filigree in a board's corners: a ring, a stroke and two curls. */
function Corners() {
  const corner = (place: string) => (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`pointer-events-none absolute size-6 text-(color:--game-bronze) ${place}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.3}
      strokeLinecap="round"
    >
      <circle cx="6" cy="6" r="2.6" />
      <path d="M8.6 8.6 L13.5 13.5" />
      <path d="M10 3.2 C14 2.6 17 4.2 21.5 3" />
      <path d="M3.2 10 C2.6 14 4.2 17 3 21.5" />
    </svg>
  );
  return (
    <>
      {corner("top-1.5 left-1.5")}
      {corner("top-1.5 right-1.5 -scale-x-100")}
      {corner("bottom-1.5 left-1.5 -scale-y-100")}
      {corner("right-1.5 bottom-1.5 -scale-100")}
    </>
  );
}

/** A box of liquid glass in a steel bevel; ornate, with the boards' filigree. */
export function Glass({
  as: Tag = "div",
  ornate = false,
  lit = false,
  className = "",
  style,
  children,
  ...rest
}: HTMLAttributes<HTMLElement> & {
  as?: "div" | "section";
  ornate?: boolean;
  lit?: boolean;
  children: ReactNode;
}) {
  return (
    <Tag
      className={`relative isolate rounded-[0.9rem] ${className}`}
      style={{ ...glass(lit), ...style }}
      {...rest}
    >
      <Bevel lit={lit} />
      {ornate ? <Corners /> : null}
      {children}
    </Tag>
  );
}

/** A thin gold rule with a knotted lozenge in the middle, under a board's title. */
export function Rule() {
  const line = (dir: string) => (
    <span
      className="h-px flex-1"
      style={{
        background: `linear-gradient(${dir}, transparent, ${c("gold-low")} 35%, ${c("gold")})`,
      }}
    />
  );
  return (
    <div aria-hidden="true" className="mx-auto flex w-[88%] items-center gap-1">
      {line("90deg")}
      <svg
        viewBox="0 0 44 12"
        className="h-3 w-11 text-(color:--game-gold)"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.2}
        strokeLinejoin="round"
      >
        <path d="M1 6 H11 M33 6 H43" />
        <path d="M22 1 L27 6 L22 11 L17 6 Z" />
        <path d="M12 6 L15 3 M12 6 L15 9 M32 6 L29 3 M32 6 L29 9" />
        <circle cx="22" cy="6" r="1.3" fill="currentColor" />
      </svg>
      {line("270deg")}
    </div>
  );
}

// ---- shapes cut at the corners (clip paths) ----

/** A rectangle with its corners cut at 45°, `cut` deep, `inset` in. */
function chamfer(cut: string, inset = "0px"): string[] {
  const a = `calc(${inset} + ${cut})`;
  const b = `calc(100% - ${inset} - ${cut})`;
  const j = `calc(100% - ${inset})`;
  return [
    `${a} ${inset}`,
    `${b} ${inset}`,
    `${j} ${a}`,
    `${j} ${b}`,
    `${b} ${j}`,
    `${a} ${j}`,
    `${inset} ${b}`,
    `${inset} ${a}`,
  ];
}

/** A banner with pointed ends, `point` deep, `inset` in. */
function pointed(point: string, inset = "0px"): string[] {
  const a = `calc(${inset} + ${point})`;
  const b = `calc(100% - ${inset} - ${point})`;
  const j = `calc(100% - ${inset})`;
  return [
    `${a} ${inset}`,
    `${b} ${inset}`,
    `${j} 50%`,
    `${b} ${j}`,
    `${a} ${j}`,
    `${inset} 50%`,
  ];
}

const shape = (pts: string[]): string => `polygon(${pts.join(", ")})`;

/** The band between two outlines: a rim with see-through stone inside it. */
const band = (outer: string[], inner: string[]): string =>
  `polygon(evenodd, ${[...outer, outer[0], ...inner, inner[0]].join(", ")})`;

/** One painted layer of a cut shape, behind the content. */
function Layer({
  clip,
  paint,
  className = "",
  style,
}: {
  clip: string;
  paint: string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 -z-10 ${className}`}
      style={{ ...style, clipPath: clip, background: paint }}
    />
  );
}

/**
 * A cut shape's rim with its drop shadow on the rim alone: a shadow on the
 * whole shape is a filter, and a filter would hide the night from the glass
 * inside it.
 */
function ShadowedRim({
  shadow,
  children,
}: {
  shadow: string;
  children: ReactNode;
}) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10"
      style={{ filter: `drop-shadow(${shadow} ${c("ink")})` }}
    >
      {children}
    </span>
  );
}

/**
 * The designer's ember cracks at the title plaque's two ends
 * (assets/files.ts): each end is the plaque's full height from its corner, as
 * the designer laid it over the plaque, and shrinks into its lower corner
 * where the plaque is narrow, so the cracks never reach the middle.
 */
function PlaqueCracks({ art }: { art: ArtUrl }) {
  const end =
    "pointer-events-none absolute top-0 -z-10 h-full w-auto max-w-[30%] object-contain select-none";
  return (
    <>
      <Art
        url={art("plaqueCracksLeft")}
        className={`${end} left-0`}
        style={{ objectPosition: "left bottom" }}
      />
      <Art
        url={art("plaqueCracksRight")}
        className={`${end} right-0`}
        style={{ objectPosition: "right bottom" }}
      />
    </>
  );
}

/**
 * The title plaque: obsidian glass in a steel bevel, its corners cut, with a
 * stepped inner line and the designer's ember cracks at both ends, each with
 * its gold glyph (they took the place of the drawn cracks and runes). The
 * cracks lie inside the glass, between its base and its dark gradient, and a
 * slight reflection crosses its face. The night shows faintly through it.
 */
export function Plaque({
  art,
  children,
  className = "",
  ...rest
}: HTMLAttributes<HTMLDivElement> & { art: ArtUrl; children: ReactNode }) {
  const cut = "1.15rem";
  const face = shape(chamfer(cut, "5px"));
  return (
    <div className={`relative isolate ${className}`} {...rest}>
      <Layer clip={face} paint={OBSIDIAN_GLASS_BASE} style={GLASS_BLUR} />
      <PlaqueCracks art={art} />
      <Layer clip={face} paint={OBSIDIAN_GLASS_DARK} />
      <ShadowedRim shadow="0 10px 14px">
        <Layer
          clip={band(chamfer(cut), chamfer(cut, "1.5px"))}
          paint={c("ink")}
        />
        <Layer
          clip={band(chamfer(cut, "1.5px"), chamfer(cut, "5px"))}
          paint={STEEL}
        />
      </ShadowedRim>
      <Layer
        clip={band(chamfer(cut, "9px"), chamfer(cut, "10px"))}
        paint={mix("steel", 38)}
      />
      <Layer clip={face} paint={GLASS_REFLECTION} />
      {children}
    </div>
  );
}

/**
 * A ribbon: a steel-rimmed obsidian banner with pointed ends, for names, the
 * tagline and the round's line. Lit, its rim is gold. As glass, its stone is
 * slightly see-through, with the night faintly behind it.
 */
export function Ribbon({
  children,
  className = "",
  lit = false,
  glass: asGlass = false,
  ...rest
}: HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
  lit?: boolean;
  glass?: boolean;
}) {
  const point = "0.9em";
  if (asGlass) {
    return (
      <div
        className={`relative isolate flex items-center justify-center px-[1.3em] ${className}`}
        {...rest}
      >
        <Layer
          clip={shape(pointed(point, "4px"))}
          paint={RIBBON_GLASS}
          style={GLASS_BLUR}
        />
        <ShadowedRim shadow="0 4px 6px">
          <Layer
            clip={band(pointed(point), pointed(point, "1.5px"))}
            paint={c("ink")}
          />
          <Layer
            clip={band(pointed(point, "1.5px"), pointed(point, "4px"))}
            paint={lit ? GOLD : STEEL}
          />
        </ShadowedRim>
        {children}
      </div>
    );
  }
  return (
    <div
      className={`relative isolate flex items-center justify-center px-[1.3em] drop-shadow-[0_4px_6px_var(--game-ink)] ${className}`}
      {...rest}
    >
      <Layer clip={shape(pointed(point))} paint={c("ink")} />
      <Layer
        clip={band(pointed(point, "1.5px"), pointed(point, "4px"))}
        paint={lit ? GOLD : STEEL}
      />
      <Layer
        clip={shape(pointed(point, "4px"))}
        paint={`linear-gradient(180deg, ${mix("shine", 12)} 0%, transparent 45%), linear-gradient(180deg, ${c("stone-hi")}, ${c("stone")} 60%, ${c("ink")})`}
      />
      {children}
    </div>
  );
}

/**
 * The timer bar's frame, in its picture's pixels (art/timer-frame.webp, 948
 * by 183): each end, kept whole while the middle stretches; where its opening
 * is, in from the ends and from the top and foot (the fill reaches a little
 * under the stone); how deep the opening's points are. Then, in the same
 * pixels: where the two clusters of motes sit (art/timer-motes-*.webp), from
 * the left end and the top (the left as the designer placed it over the full
 * bar, half as large again, so its sparks show), and the right one's top and
 * width (it is centred on the burning edge); and the burning edge
 * (art/timer-edge.webp), scaled so its line is half as tall again as the
 * fill: its width, where its line is across it, and its top.
 */
const TIMER = {
  h: 183,
  cap: 240,
  fillX: 46,
  fillY: 33,
  point: 29,
  motesLeft: { x: 46.5, y: -32, w: 584 },
  motesRight: { y: 8.5, w: 525 },
  edge: { w: 90.8, line: 59.5, y: -19.2 },
};

/** The timer's fill, in the designer's colours: orange ends, gold middle, a bright top. */
const FUSE = [
  `linear-gradient(180deg, ${mix("timer-shine", 85)} 0%, transparent 30%, transparent 72%, ${mix("molten-deep", 30)} 100%)`,
  `radial-gradient(42% 140% at 50% 50%, ${c("timer-hot")} 0%, transparent 100%)`,
  `linear-gradient(90deg, ${c("timer")} 0%, ${c("timer-hot")} 50%, ${c("timer")} 100%)`,
].join(", ");

/**
 * The groove the fill burns away from: liquid glass, as the boards are, a sheen
 * over a light smoke, the night showing through it.
 */
const GROOVE = [
  `linear-gradient(180deg, ${mix("shine", 16)} 0%, ${mix("shine", 4)} 30%, transparent 50%)`,
  `linear-gradient(180deg, ${mix("glass-hi", 42)} 0%, ${mix("glass", 50)} 55%, ${mix("glass", 60)} 100%)`,
].join(", ");

/**
 * The motes' slow drift up and their flicker, and the burning edge's flicker.
 * Still for those who ask for reduced motion.
 */
const TIMER_MOTION = `
@keyframes rps-motes-drift {
  0% { transform: translate3d(0, 6%, 0); opacity: 0.7; }
  45% { transform: translate3d(1.5%, -5%, 0); opacity: 1; }
  100% { transform: translate3d(-1.5%, -16%, 0); opacity: 0.6; }
}
@keyframes rps-edge-flicker {
  0%, 100% { opacity: 1; }
  30% { opacity: 0.8; }
  55% { opacity: 0.95; }
  80% { opacity: 0.75; }
}
.rps-drift { animation: rps-motes-drift 3.4s ease-in-out infinite alternate; }
.rps-drift-slow { animation: rps-motes-drift 4.6s ease-in-out -1.7s infinite alternate; }
.rps-flicker { animation: rps-edge-flicker 1.3s ease-in-out infinite; }
@keyframes rps-ember-rise {
  0% { transform: translate3d(0, 0, 0) scale(1); opacity: 0; }
  10% { opacity: 1; }
  60% { opacity: 0.85; }
  100% { transform: translate3d(var(--dx), var(--rise), 0) scale(0.3); opacity: 0; }
}
.rps-ember {
  opacity: 0;
  animation: rps-ember-rise var(--dur) cubic-bezier(0.2, 0.6, 0.4, 1) var(--delay) infinite;
}
@media (prefers-reduced-motion: reduce) {
  .rps-drift, .rps-drift-slow, .rps-flicker { animation: none; }
  .rps-ember { display: none; }
}`;

/**
 * The ember particles: where each starts in its emitter (across and down, 0
 * to 1), its size, how far it drifts sideways and rises, in the timer's
 * pixels, how long it flies and when it first sets off (seconds). Fixed, so
 * every render draws the same embers.
 */
interface Ember {
  x: number;
  y: number;
  size: number;
  dx: number;
  rise: number;
  dur: number;
  delay: number;
}

/** Off the burning edge: a dense, quick stream. */
const EDGE_EMBERS: readonly Ember[] = [
  { x: 0.5, y: 0.2, size: 14, dx: 18, rise: -120, dur: 1.6, delay: 0 },
  { x: 0.3, y: 0.5, size: 10, dx: -10, rise: -150, dur: 2.1, delay: 0.4 },
  { x: 0.7, y: 0.8, size: 12, dx: 26, rise: -105, dur: 1.4, delay: 0.9 },
  { x: 0.4, y: 0.35, size: 8, dx: 6, rise: -170, dur: 2.4, delay: 1.2 },
  { x: 0.6, y: 0.6, size: 16, dx: -18, rise: -95, dur: 1.3, delay: 0.2 },
  { x: 0.2, y: 0.9, size: 9, dx: 30, rise: -140, dur: 1.9, delay: 1.6 },
  { x: 0.8, y: 0.15, size: 11, dx: -4, rise: -130, dur: 1.7, delay: 0.7 },
  { x: 0.5, y: 0.7, size: 7, dx: 12, rise: -185, dur: 2.6, delay: 2 },
  { x: 0.35, y: 0.45, size: 13, dx: -22, rise: -110, dur: 1.5, delay: 1.1 },
  { x: 0.65, y: 0.3, size: 9, dx: 20, rise: -160, dur: 2.2, delay: 2.4 },
];

/** Off the gold: a sparse, slow drift. */
const FILL_EMBERS: readonly Ember[] = [
  { x: 0.08, y: 0.3, size: 9, dx: 10, rise: -110, dur: 3.2, delay: 0.3 },
  { x: 0.22, y: 0.1, size: 7, dx: -8, rise: -130, dur: 3.8, delay: 1.9 },
  { x: 0.37, y: 0.4, size: 10, dx: 14, rise: -95, dur: 2.9, delay: 3.1 },
  { x: 0.51, y: 0.2, size: 6, dx: -12, rise: -140, dur: 4.1, delay: 0.9 },
  { x: 0.66, y: 0.35, size: 8, dx: 8, rise: -120, dur: 3.4, delay: 2.6 },
  { x: 0.8, y: 0.15, size: 9, dx: -6, rise: -105, dur: 3.0, delay: 4 },
  { x: 0.93, y: 0.3, size: 7, dx: 12, rise: -125, dur: 3.6, delay: 1.4 },
];

/**
 * A field of ember particles in the timer: each a glowing spark in the
 * timer's colours that sets off from its place in the field, flies up and
 * sideways, shrinks and fades, then sets off again. Screened, so it glows.
 */
function EmberField({
  embers,
  u,
  style,
  className = "",
}: {
  embers: readonly Ember[];
  u: (n: number) => string;
  style: CSSProperties;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute -z-10 mix-blend-screen ${className}`}
      style={style}
    >
      {embers.map((e, i) => (
        <span
          key={i}
          className="rps-ember absolute rounded-full"
          style={
            {
              left: `${e.x * 100}%`,
              top: `${e.y * 100}%`,
              width: u(e.size * 1.5),
              height: u(e.size * 1.5),
              marginLeft: u(-e.size * 0.75),
              marginTop: u(-e.size * 0.75),
              background: `radial-gradient(circle, ${c("timer-shine")} 0%, ${c("timer")} 40%, ${mix("ember", 0)} 70%)`,
              boxShadow: `0 0 ${u(e.size * 1.2)} ${c("timer")}`,
              "--dx": u(e.dx),
              "--rise": u(e.rise),
              "--dur": `${e.dur}s`,
              "--delay": `${e.delay}s`,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}

/**
 * The round's timer, over the fighters, after the designer's bar, as liquid
 * glass: a see-through gold fill veined with glowing cracks, over a groove of
 * clear glass, in a stone frame with pointed ends, with motes
 * floating at both ends. As the time `left` (1 full, 0 none) runs out, the
 * fill burns down from the right towards its left end, cut straight across
 * by the designer's burning edge, which flickers; the right-hand motes drift
 * about the edge as it goes. It stays full between a match's rounds. Unless
 * `lit` (a match is running), the gold and all its light fade out, leaving
 * the bar grey liquid glass, and fade back in when a match starts. The frame's
 * ends keep their shape and its middle stretches, so the bar fits any width;
 * its height is --bar-h.
 */
export function TimerBar({
  art,
  left,
  lit = true,
  children,
  className = "",
  ...rest
}: HTMLAttributes<HTMLDivElement> & {
  art: ArtUrl;
  left: number;
  /** A match is running: the gold shows. */
  lit?: boolean;
  children: ReactNode;
}) {
  const u = (n: number) => `calc(var(--bar-h) * ${(n / TIMER.h).toFixed(4)})`;
  const fraction = Math.min(1, Math.max(0, left));
  const c0 = u(TIMER.point);
  const hexagon = `polygon(${c0} 0, calc(100% - ${c0}) 0, 100% 50%, calc(100% - ${c0}) 100%, ${c0} 100%, 0 50%)`;
  // the fill's width, in the bar's: how far the burnt part reaches in
  const fillWidth = `(100% - 2 * ${u(TIMER.fillX)})`;
  const out = fraction <= 0 || !lit;
  // the edge shows only while the fill is cut: not full, not gone
  const burning = lit && fraction > 0 && fraction < 0.995;
  const frame = art("timerFrame");
  const cracks = art("timerCracks");
  const edge = art("timerEdge");
  const run =
    // the burn follows the clock; the gold fades in and out more slowly
    "transition-[clip-path,left,right,opacity] [transition-duration:300ms,300ms,300ms,700ms] ease-linear";
  // screened, so the light shows over the gold as well as the groove
  const glow = "pointer-events-none absolute -z-10 mix-blend-screen";
  return (
    <div
      className={`relative isolate flex h-(--bar-h) items-center justify-center [--bar-h:3.25rem] sm:[--bar-h:3.75rem] ${className}`}
      style={{ paddingInline: u(TIMER.cap / 2) }}
      data-left={fraction.toFixed(2)}
      data-lit={lit ? "on" : "off"}
      {...rest}
    >
      <style>{TIMER_MOTION}</style>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -z-10"
        style={{
          inset: `${u(TIMER.fillY)} ${u(TIMER.fillX)}`,
          clipPath: hexagon,
          background: GROOVE,
          ...GLASS_BLUR,
        }}
      >
        {/* the fill, cut straight across where it has burnt to */}
        <span
          className={`absolute inset-0 ${run}`}
          style={{
            clipPath: `inset(0 ${((1 - fraction) * 100).toFixed(3)}% 0 0)`,
            background: FUSE,
            // gold glass: the night shows faintly through it
            opacity: out ? 0 : 0.86,
          }}
        >
          {cracks ? (
            <span
              className="absolute inset-0"
              style={{
                background: `url("${cracks}") center / 100% auto no-repeat`,
              }}
            />
          ) : null}
        </span>
      </span>
      {frame ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            borderStyle: "solid",
            borderColor: "transparent",
            borderWidth: `0 ${u(TIMER.cap)}`,
            borderImageSource: `url("${frame}")`,
            borderImageSlice: `0 ${TIMER.cap} fill`,
            borderImageRepeat: "stretch",
            // the stone a touch see-through, with the glass
            opacity: 0.9,
          }}
        />
      ) : (
        <Layer clip={hexagon} paint={mix("ink", 80)} />
      )}
      {edge ? (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -z-10 ${run}`}
          style={{
            left: `calc(${u(TIMER.fillX)} + ${fillWidth} * ${fraction.toFixed(4)} - ${u(TIMER.edge.line)})`,
            top: u(TIMER.edge.y),
            width: u(TIMER.edge.w),
            opacity: burning ? 1 : 0,
            // a hot halo round the line, as the reference's cut glows
            filter: `drop-shadow(0 0 3px ${c("timer-hot")}) drop-shadow(0 0 9px ${c("timer")})`,
          }}
        >
          <Art
            url={edge}
            className="rps-flicker block h-auto w-full select-none"
          />
        </span>
      ) : null}
      <span
        aria-hidden="true"
        className={`${glow} ${run}`}
        style={{
          left: u(TIMER.motesLeft.x),
          top: u(TIMER.motesLeft.y),
          width: u(TIMER.motesLeft.w),
          opacity: out ? 0 : 1,
        }}
      >
        <Art
          url={art("timerMotesLeft")}
          className="rps-drift-slow block h-auto w-full select-none"
        />
      </span>
      <span
        aria-hidden="true"
        className={`${glow} ${run}`}
        style={{
          left: `calc(${u(TIMER.fillX)} + ${fillWidth} * ${fraction.toFixed(4)} - ${u(TIMER.motesRight.w / 2)})`,
          top: u(TIMER.motesRight.y),
          width: u(TIMER.motesRight.w),
          opacity: out ? 0 : 1,
        }}
      >
        <Art
          url={art("timerMotesRight")}
          className="rps-drift block h-auto w-full select-none"
        />
      </span>
      {/* embers rising off the gold, and in a stream off the burning edge */}
      <EmberField
        embers={FILL_EMBERS}
        u={u}
        style={{
          left: u(TIMER.fillX),
          top: u(TIMER.fillY),
          bottom: u(TIMER.fillY),
          width: `calc(${fillWidth} * ${fraction.toFixed(4)})`,
          opacity: out ? 0 : 1,
        }}
        className={run}
      />
      <EmberField
        embers={EDGE_EMBERS}
        u={u}
        style={{
          left: `calc(${u(TIMER.fillX)} + ${fillWidth} * ${fraction.toFixed(4)} - ${u(12)})`,
          top: u(TIMER.fillY),
          bottom: u(TIMER.fillY),
          width: u(24),
          opacity: burning ? 1 : 0,
        }}
        className={run}
      />
      {children}
    </div>
  );
}

/** A seat's tile: dark glass with a steel edge; lit, a gold one. */
export function tile(lit: boolean): CSSProperties {
  return {
    background: [
      `linear-gradient(180deg, ${mix("shine", 8)} 0%, transparent 45%)`,
      `linear-gradient(180deg, ${mix("glass-hi", 88)}, ${mix("glass", 92)})`,
    ].join(", "),
    boxShadow: [
      lit ? `0 0 14px ${mix("gold", 50)}` : null,
      `0 0 0 1px ${c("ink")}`,
      `inset 0 0 0 1.5px ${lit ? c("gold") : mix("steel-low", 90)}`,
      `inset 0 1px 0 ${mix("steel-light", 45)}`,
      `0 4px 8px ${mix("ink", 55)}`,
    ]
      .filter(Boolean)
      .join(", "),
  };
}

/**
 * The bet bar: dark stone glass in a steel bevel, cut at the corners, with
 * the stepped triangles of the design's trim at both ends. Its glass is as
 * clear as the ribbon's.
 */
export function StoneBar({
  children,
  className = "",
  ...rest
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  const cut = "1.25rem";
  const trim = (place: string) => (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute inset-y-0 flex flex-col justify-between py-2 text-(color:--game-steel) ${place}`}
    >
      {["", "-scale-y-100"].map((flip) => (
        <svg
          key={flip}
          viewBox="0 0 20 20"
          className={`size-4 ${flip}`}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.2}
          strokeLinejoin="round"
        >
          <path d="M4 3 H16 L4 15 Z" />
          <path d="M7 6 H10 L7 9 Z" />
        </svg>
      ))}
    </span>
  );
  return (
    <div className={`relative isolate ${className}`} {...rest}>
      <Layer
        clip={shape(chamfer(cut, "4px"))}
        paint={SLATE_GLASS}
        style={GLASS_BLUR}
      />
      <ShadowedRim shadow="0 8px 12px">
        <Layer
          clip={band(chamfer(cut), chamfer(cut, "1.5px"))}
          paint={c("ink")}
        />
        <Layer
          clip={band(chamfer(cut, "1.5px"), chamfer(cut, "4px"))}
          paint={STEEL}
        />
      </ShadowedRim>
      {trim("left-2")}
      {trim("right-2 -scale-x-100")}
      {children}
    </div>
  );
}

/**
 * The Place Bet's face, inside its button: the designer's three layers, the
 * amber onyx, its bronze frame and the frame's gold runes
 * (assets/files.ts), stacked over the whole button, which keeps their
 * proportions. Between the onyx and the frame, the stone is lit from within
 * and its edge glows where the frame meets it; both are masked to the onyx,
 * so nothing spills past the frame. Until the onyx has loaded, a molten core
 * stands in.
 */
/** Each tier's Place Bet onyx (the frame and runes are the same bronze). */
const ONYX: Readonly<Record<Tier, ArtName>> = {
  forest: "placeBetFace",
  water: "placeBetFaceSea",
  hex: "placeBetFaceHex",
  visayan: "placeBetFaceVisayan",
  pantheon: "placeBetFacePantheon",
};

/**
 * A tier's glow on an element and what it holds: its ember and molten slots
 * (skins/glows.ts) in place of the table's own, so a button can burn in
 * another tier's colours.
 */
export const tierGlow = (tier: Tier): CSSProperties =>
  Object.fromEntries(
    GLOW_SLOTS.map((slot) => [`--game-${slot}`, c(`${tier}-${slot}`)])
  ) as CSSProperties;

export function PlaceBetFace({ art, tier }: { art: ArtUrl; tier: Tier }) {
  const onyx = art(ONYX[tier]);
  const frame = art("placeBetFrame");
  if (!onyx)
    return <Layer clip={shape(chamfer("8cqw", "5cqw"))} paint={MOLTEN} />;
  const layer =
    "pointer-events-none absolute inset-0 -z-10 size-full select-none";
  const onOnyx: CSSProperties = {
    WebkitMaskImage: `url("${onyx}")`,
    maskImage: `url("${onyx}")`,
    WebkitMaskSize: "100% 100%",
    maskSize: "100% 100%",
  };
  return (
    <>
      <Art url={onyx} className={layer} />
      {ONYX_LIGHT.map(({ paint, blend }) => (
        <span
          key={paint}
          aria-hidden="true"
          className={layer}
          style={{ ...onOnyx, background: paint, mixBlendMode: blend }}
        />
      ))}
      {/* the frame's lip lights the onyx's edge: its glow, on the onyx alone */}
      <span aria-hidden="true" className={layer} style={onOnyx}>
        <Art
          url={frame}
          className="absolute inset-0 size-full"
          style={{ filter: ONYX_RIM }}
        />
      </span>
      <Art url={frame} className={layer} />
      <Art url={art("placeBetRunes")} className={layer} />
    </>
  );
}

/** A round outcome's badge: glossy red, gold or steel, in a bright rim. */
export function badge(outcome: "win" | "tie" | "lose"): CSSProperties {
  return {
    background: [
      `linear-gradient(180deg, ${mix("shine", 34)} 0%, ${mix("shine", 6)} 46%, transparent 52%)`,
      `linear-gradient(180deg, ${c(outcome)} 0%, ${c(`${outcome}-deep`)} 100%)`,
    ].join(", "),
    boxShadow: [
      `0 0 0 1px ${c("ink")}`,
      `inset 0 0 0 1.5px ${mix(outcome, 85)}`,
      `inset 0 2px 1px ${mix("shine", 40)}`,
      `inset 0 -3px 5px ${mix("ink", 45)}`,
      `0 3px 6px ${mix("ink", 55)}`,
    ].join(", "),
  };
}

/** A bronze-ringed obsidian dome: the bet's minus and plus. */
export function Dome({ glyph }: { glyph: "minus" | "plus" }) {
  const bar = "absolute top-1/2 left-1/2 -translate-1/2 rounded-[1px]";
  return (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          background: [
            `radial-gradient(75% 55% at 50% 16%, ${mix("shine", 30)}, transparent 70%)`,
            `radial-gradient(circle at 50% 45%, ${c("stone-hi")} 0%, ${c("stone")} 60%, ${c("ink")} 100%)`,
          ].join(", "),
          boxShadow: `inset 0 -4px 6px ${mix("ink", 70)}, 0 5px 10px ${mix("ink", 60)}`,
        }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full"
        style={ring(BRONZE, 3)}
      />
      <span
        aria-hidden="true"
        className={`${bar} h-[14%] w-[44%]`}
        style={{
          background: GOLD,
          boxShadow: `0 1px 1px ${c("ink")}`,
        }}
      />
      {glyph === "plus" ? (
        <span
          aria-hidden="true"
          className={`${bar} h-[44%] w-[14%]`}
          style={{ background: GOLD }}
        />
      ) : null}
    </>
  );
}

/** The sunken well the bet amount sits in, with steel lips. */
export function well(): CSSProperties {
  return {
    background: `linear-gradient(180deg, ${c("ink")} 0%, ${c("stone")} 45%, ${c("ink")} 100%)`,
    boxShadow: [
      `inset 0 3px 6px ${mix("ink", 90)}`,
      `inset 0 0 0 1px ${mix("steel-low", 70)}`,
      `0 1px 0 ${mix("steel", 30)}`,
    ].join(", "),
  };
}

export type ChipLook = "obsidian" | "jade" | "bronze";

/** The chips' looks, in order, as on the design's bet bar. */
export const CHIP_LOOKS: readonly ChipLook[] = [
  "obsidian",
  "obsidian",
  "jade",
  "bronze",
  "obsidian",
];

/**
 * An embossed chip: gold inserts round its rim, a gold ring, a sunk face;
 * picked, it glows gold.
 */
export function chip(look: ChipLook, picked = false): CSSProperties {
  const [face, rim] = {
    obsidian: ["stone-hi", "stone"],
    jade: ["jade", "jade-deep"],
    bronze: ["gold-low", "gold-deep"],
  }[look];
  return {
    background: [
      `radial-gradient(circle at 38% 28%, ${mix("shine", 22)}, transparent 42%)`,
      `radial-gradient(circle closest-side, ${c(face!)} 0 52%, ${c("gold")} 54% 57%, ${c(rim!)} 59% 69%, transparent 70%)`,
      `repeating-conic-gradient(from -7deg, ${c("gold")} 0 14deg, ${c(rim!)} 14deg 45deg)`,
    ].join(", "),
    boxShadow: [
      `0 0 0 1.5px ${c("ink")}`,
      picked ? `0 0 0 3.5px ${c("gold-light")}` : null,
      picked ? `0 0 16px 4px ${mix("gold", 70)}` : null,
      `inset 0 0 0 1.5px ${mix("gold-light", 40)}`,
      `inset 0 -3px 4px ${mix("ink", 55)}`,
      `0 5px 8px ${mix("ink", 60)}`,
    ]
      .filter(Boolean)
      .join(", "),
  };
}

/** A small obsidian plate with a steel edge: Leave, Back, Close. */
export const plateButton =
  "inline-flex min-h-11 items-center justify-center rounded-md px-4 font-display text-sm font-bold tracking-wide text-text uppercase [text-shadow:0_1px_1px_var(--game-ink)] bg-[linear-gradient(180deg,var(--game-stone-hi),var(--game-stone))] shadow-[0_0_0_1px_var(--game-ink),inset_0_0_0_1px_var(--game-steel-low),inset_0_1px_0_var(--game-steel),0_3px_6px_var(--game-ink)] transition enabled:hover:brightness-125 disabled:cursor-not-allowed disabled:opacity-60";

/**
 * A plate of liquid glass: the stone plate's shape and lettering, in the
 * boards' glass (with `glass()` and a `Bevel` inside it).
 */
export const glassPlate =
  "relative isolate inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 font-display text-sm font-bold tracking-wide text-text uppercase [text-shadow:0_1px_1px_var(--game-ink)] transition enabled:hover:brightness-125 disabled:cursor-not-allowed disabled:opacity-60";

/** A gold plate: a form's main action. */
export const goldButton =
  "inline-flex min-h-11 items-center justify-center rounded-md px-4 font-display text-sm font-bold tracking-wide text-(color:--game-gold-deep) uppercase bg-[linear-gradient(180deg,var(--game-gold-light),var(--game-gold)_50%,var(--game-gold-low))] shadow-[0_0_0_1px_var(--game-ink),inset_0_1px_0_var(--game-gold-light),inset_0_-2px_3px_var(--game-gold-deep),0_3px_6px_var(--game-ink)] transition enabled:hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60";

/** A pane of glass for forms and notices beside the boards. */
export const glassCard =
  "flex flex-col gap-3 rounded-xl bg-(color:--game-glass)/80 p-4 backdrop-blur-md shadow-[0_0_0_1px_var(--game-ink),inset_0_0_0_1px_var(--game-steel-low),inset_0_1px_0_var(--game-steel),0_12px_24px_var(--game-ink)]";

/**
 * The night under the background picture, seen only while it loads (or if it
 * is missing): moonlight in the clouds over a dark forest, where the picture
 * has them.
 */
const NIGHT = [
  `radial-gradient(9% 14% at 61.5% 17.5%, ${mix("moon", 45)} 0%, ${mix("night-cloud", 55)} 45%, transparent 78%)`,
  `radial-gradient(62% 42% at 58% 24%, ${mix("night-cloud", 78)}, transparent 74%)`,
  `radial-gradient(40% 30% at 22% 28%, ${mix("night-cloud", 42)}, transparent 72%)`,
  `linear-gradient(180deg, ${c("night-top")} 0%, ${c("night-mid")} 28%, ${c("night-low")} 62%, ${c("night-ground")} 100%)`,
].join(", ");

/** The background picture's size, in pixels. */
const PLATE = { w: 2000, h: 1125 };

/**
 * Where the mockup's props stand on the background, in its pixels: the
 * rectangles they were cut from (assets/src/bato-bato-pick/source/slice.cjs.txt).
 */
const PROPS: readonly { name: ArtName; x: number; y: number; w: number }[] = [
  { name: "propsLeft", x: 36, y: 784, w: 344 },
  { name: "propsRight", x: 1656, y: 736, w: 344 },
];

/**
 * Each tier's background, with what stands on its ground: the village's
 * coins and skull; the sea floor has its own. Both are the game's own
 * pictures, not a skin's, so Roster Select can show either at any table.
 */
const SCENES: Readonly<Record<Tier, { scene: ArtName; props: typeof PROPS }>> =
  {
    forest: { scene: "scene", props: PROPS },
    water: { scene: "sceneSea", props: [] },
    hex: { scene: "sceneHex", props: [] },
    visayan: { scene: "sceneVisayan", props: [] },
    pantheon: { scene: "scenePantheon", props: [] },
  };

const pct = (n: number, of: number) => `${(n / of) * 100}%`;

/**
 * How far the scene drifts against the cursor, at most, in pixels each way,
 * and how much it is enlarged so its edges never show while it does.
 */
const DRIFT = { x: 14, y: 9, scale: 1.04 };

/**
 * Drifts the element it is given a little against the cursor while `on`: the
 * further the cursor is from the window's middle, the further it moves, up
 * to DRIFT, easing after it. Off, it lies still.
 */
function useDrift(on: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !on) return;
    let frame = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const x = (0.5 - e.clientX / window.innerWidth) * 2;
        const y = (0.5 - e.clientY / window.innerHeight) * 2;
        el.style.transform = `translate3d(${(x * DRIFT.x).toFixed(1)}px, ${(y * DRIFT.y).toFixed(1)}px, 0) scale(${DRIFT.scale})`;
      });
    };
    el.style.transform = `scale(${DRIFT.scale})`;
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(frame);
      el.style.transform = "";
    };
  }, [on]);
  return ref;
}

/**
 * The scene: a tier's background (the designer's moonlit village, the
 * sea's sunken ruins or the blood-moon hamlet), whole, filling the window whatever its shape (cropped
 * at the edges, never stretched), with the village's coins and skull on its
 * ground. Changing `tier` fades one into the other. They are placed on the picture's
 * own grid, so they stay on the same spot of ground at any size. It stays put
 * while the page scrolls, and catches no clicks. With `moving`, it drifts a
 * little against the cursor (the player's setting).
 */
export function Scene({
  art,
  tier,
  moving = false,
  children,
  testId,
}: {
  art: ArtUrl;
  /** The tier whose background shows. */
  tier: Tier;
  moving?: boolean;
  children: ReactNode;
  testId: string;
}) {
  const drift = useDrift(moving);
  return (
    <section
      className="relative isolate min-h-dvh w-full font-body text-text"
      data-testid={testId}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden [container-type:size]"
      >
        <div
          ref={drift}
          className="absolute inset-0 transition-transform duration-700 ease-out will-change-transform"
          data-testid={`${testId}.scene`}
          data-moving={moving ? "on" : "off"}
        >
          <div
            className="absolute top-1/2 left-1/2 aspect-video w-[max(100cqw,calc(100cqh*16/9))] -translate-x-1/2 -translate-y-1/2"
            style={{ background: NIGHT }}
          >
            {(Object.keys(SCENES) as Tier[]).map((name) => (
              <div
                key={name}
                className={`absolute inset-0 transition-opacity duration-700 ease-out motion-reduce:transition-none ${
                  name === tier ? "opacity-100" : "opacity-0"
                }`}
                data-testid={`${testId}.scene.${name}`}
                data-shown={name === tier ? "yes" : "no"}
              >
                <Art
                  url={art(SCENES[name].scene)}
                  className="absolute inset-0 size-full object-cover select-none"
                />
                {SCENES[name].props.map(({ name: prop, x, y, w }) => (
                  <Art
                    key={prop}
                    url={art(prop)}
                    className="absolute select-none"
                    style={{
                      left: pct(x, PLATE.w),
                      top: pct(y, PLATE.h),
                      width: pct(w, PLATE.w),
                    }}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      {children}
    </section>
  );
}
