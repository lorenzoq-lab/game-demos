"use client";
// Bato Bato Pick's materials, drawn in CSS after the design so they stay sharp
// at any size: smoked liquid glass in steel bevels, obsidian plaques cut at
// the corners with ember cracks and runes, steel ribbons, glossy outcome
// badges, embossed chips, bronze-ringed domes and the molten Place Bet, over
// the designer's moonlit village. Every colour is one of the skin's slots
// (skins/default.ts), read through its --game-<slot> variable; the pictures
// are the game's files (art.tsx).
import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import type { ArtName } from "../assets/files";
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

/** Obsidian: the plaques' stone, with a sheen on top and a faint mottling. */
const OBSIDIAN = [
  `radial-gradient(120% 70% at 50% -10%, ${mix("shine", 11)}, transparent 55%)`,
  `radial-gradient(40% 60% at 18% 70%, ${mix("stone-hi", 55)}, transparent 70%)`,
  `radial-gradient(35% 55% at 82% 35%, ${mix("stone-hi", 45)}, transparent 70%)`,
  `linear-gradient(180deg, ${c("stone-hi")} 0%, ${c("stone")} 55%, ${c("ink")} 100%)`,
].join(", ");

/** Dark stone with a sheen along the top: the bet bar. */
const SLATE = [
  `linear-gradient(180deg, ${mix("shine", 9)} 0%, transparent 42%)`,
  `linear-gradient(180deg, ${c("stone-hi")} 0%, ${c("stone")} 55%, ${c("ink")} 100%)`,
].join(", ");

/** Molten amber: the Place Bet's core, white-hot in the middle, charred at the edges. */
const MOLTEN = [
  `linear-gradient(180deg, ${mix("ember-hot", 38)} 0%, transparent 30%, transparent 78%, ${mix("molten-deep", 60)} 100%)`,
  `radial-gradient(farthest-side at 50% 52%, ${c("ember-hot")} 0%, ${c("ember")} 34%, ${c("molten")} 58%, ${c("ember-deep")} 86%, ${c("molten-deep")} 100%)`,
].join(", ");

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
 * Smoked liquid glass: the night shows through it, blurred, with a sheen
 * across the top and a lens-bright upper edge. Lit, it glows gold from
 * inside, as the design's selected card does.
 */
export function glass(lit = false, opacity = 74): CSSProperties {
  return {
    background: [
      `linear-gradient(180deg, ${mix("shine", 10)} 0%, ${mix("shine", 3)} 20%, transparent 42%)`,
      `linear-gradient(180deg, ${mix("glass-hi", opacity - 4)} 0%, ${mix("glass", opacity)} 46%, ${mix("glass", opacity + 10)} 100%)`,
    ].join(", "),
    backdropFilter: "blur(14px) saturate(150%)",
    WebkitBackdropFilter: "blur(14px) saturate(150%)",
    boxShadow: [
      lit ? `0 0 26px ${mix("gold", 55)}` : null,
      `0 16px 32px ${mix("ink", 55)}`,
      `0 0 0 1px ${mix("ink", 85)}`,
      `inset 1px 1px 0 ${mix("shine", 20)}`,
      lit
        ? `inset 0 0 22px ${mix("gold", 32)}`
        : `inset 0 0 28px ${mix("ink", 45)}`,
    ]
      .filter(Boolean)
      .join(", "),
  };
}

/** The steel (or, lit, gold) bevel round a glass box: an overlay span. */
export function Bevel({ lit = false }: { lit?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 rounded-[inherit]"
      style={ring(lit ? GOLD : STEEL, lit ? 2.5 : 1.5)}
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
}: {
  clip: string;
  paint: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 -z-10 ${className}`}
      style={{ clipPath: clip, background: paint }}
    />
  );
}

/** Glowing cracks in the stone, as at the ends of the design's title plaque. */
function Cracks({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 40 100"
      preserveAspectRatio="none"
      className={`pointer-events-none absolute -z-10 text-(color:--game-ember) drop-shadow-[0_0_3px_var(--game-ember)] ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <g vectorEffect="non-scaling-stroke">
        <path
          vectorEffect="non-scaling-stroke"
          d="M3 6 L11 15 L8 24 L16 33 L13 42"
        />
        <path vectorEffect="non-scaling-stroke" d="M11 15 L21 13 L27 20" />
        <path vectorEffect="non-scaling-stroke" d="M30 38 L34 48 L29 57" />
        <path
          vectorEffect="non-scaling-stroke"
          d="M8 60 L15 69 L11 78 L19 89"
        />
        <path vectorEffect="non-scaling-stroke" d="M15 69 L26 65" />
      </g>
    </svg>
  );
}

/** Runes: angular glyphs carved and glowing, as round the design's buttons. */
const RUNE_PATHS = {
  fehu: "M3 1 V13 M3 4.5 L8 1.5 M3 8 L8 5",
  raido: "M3 1 V13 M3 1 L7.5 4 L3 7 L8 13",
  kaunan: "M8 2 L3 7 L8 12",
  algiz: "M5 2 V13 M5 6.5 L1.5 2 M5 6.5 L8.5 2",
  gebo: "M1.5 2 L8.5 12 M8.5 2 L1.5 12",
  tiwaz: "M5 2 V13 M5 2 L1.5 5.5 M5 2 L8.5 5.5",
  dagaz: "M1.5 2 V12 L8.5 2 V12 Z",
  naudiz: "M5 1 V13 M2 5 L8 9",
} as const;

type Rune = keyof typeof RUNE_PATHS;

function Runes({ names, className }: { names: Rune[]; className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute flex gap-[0.2em] text-(color:--game-gold-light) drop-shadow-[0_0_3px_var(--game-ember)] ${className}`}
    >
      {names.map((name, i) => (
        <svg
          key={i}
          viewBox="0 0 10 14"
          className="h-[1em] w-[0.72em]"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.4}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d={RUNE_PATHS[name]} />
        </svg>
      ))}
    </span>
  );
}

/**
 * The title plaque: obsidian in a steel bevel, its corners cut, with a
 * stepped inner line, ember cracks at both ends and runes in the lower
 * corners.
 */
export function Plaque({
  children,
  className = "",
  ...rest
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  const cut = "1.15rem";
  return (
    <div
      className={`relative isolate drop-shadow-[0_10px_14px_var(--game-ink)] ${className}`}
      {...rest}
    >
      <Layer clip={shape(chamfer(cut))} paint={c("ink")} />
      <Layer
        clip={band(chamfer(cut, "1.5px"), chamfer(cut, "5px"))}
        paint={STEEL}
      />
      <Layer clip={shape(chamfer(cut, "5px"))} paint={OBSIDIAN} />
      <Layer
        clip={band(chamfer(cut, "9px"), chamfer(cut, "10px"))}
        paint={mix("steel", 38)}
      />
      <Cracks className="inset-y-[14%] left-3 w-[clamp(1.4rem,4%,2.6rem)]" />
      <Cracks className="inset-y-[14%] right-3 w-[clamp(1.4rem,4%,2.6rem)] -scale-x-100" />
      <Runes
        names={["naudiz", "kaunan"]}
        className="bottom-2.5 left-[9%] text-[0.55rem] opacity-80"
      />
      <Runes
        names={["gebo", "tiwaz"]}
        className="right-[9%] bottom-2.5 text-[0.55rem] opacity-80"
      />
      {children}
    </div>
  );
}

/**
 * A ribbon: a steel-rimmed obsidian banner with pointed ends, for names, the
 * tagline and the round's line. Lit, its rim is gold.
 */
export function Ribbon({
  children,
  className = "",
  lit = false,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode; lit?: boolean }) {
  const point = "0.9em";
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
 * The tab over the fighters: dark glass narrowing to the top, its top and
 * slanted sides rimmed in steel. Its bottom edge tucks under what follows.
 */
export function Tab({
  children,
  className = "",
  ...rest
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  const slant = "1.6em";
  const outline = (inset: number) => [
    `calc(${slant} + ${inset}px) ${inset}px`,
    `calc(100% - ${slant} - ${inset}px) ${inset}px`,
    `calc(100% - ${inset * 0.6}px) 100%`,
    `${inset * 0.6}px 100%`,
  ];
  return (
    <div
      className={`relative isolate flex items-center justify-center px-[2.4em] ${className}`}
      {...rest}
    >
      <Layer clip={shape(outline(0))} paint={c("ink")} />
      <Layer clip={band(outline(1.5), outline(4))} paint={STEEL} />
      <Layer
        clip={shape(outline(4))}
        paint={`linear-gradient(180deg, ${mix("shine", 10)} 0%, transparent 40%), linear-gradient(180deg, ${mix("glass-hi", 94)}, ${mix("glass", 97)})`}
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
 * The bet bar: dark stone in a steel bevel, cut at the corners, with the
 * stepped triangles of the design's trim at both ends.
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
    <div
      className={`relative isolate drop-shadow-[0_8px_12px_var(--game-ink)] ${className}`}
      {...rest}
    >
      <Layer clip={shape(chamfer(cut))} paint={c("ink")} />
      <Layer
        clip={band(chamfer(cut, "1.5px"), chamfer(cut, "4px"))}
        paint={STEEL}
      />
      <Layer clip={shape(chamfer(cut, "4px"))} paint={SLATE} />
      {trim("left-2")}
      {trim("right-2 -scale-x-100")}
      {children}
    </div>
  );
}

/**
 * The Place Bet's face, inside its button: an obsidian frame with runes in
 * its corners round a gold bezel and a core of molten amber veined with
 * light.
 */
export function MoltenFace() {
  const cut = "1.5rem";
  const core = "1.05rem";
  const bezel = "0.95rem";
  const inner = `calc(${bezel} + 4px)`;
  return (
    <>
      <Layer clip={shape(chamfer(cut))} paint={c("ink")} />
      <Layer
        clip={band(chamfer(cut, "1.5px"), chamfer(cut, "4px"))}
        paint={STEEL}
      />
      <Layer clip={shape(chamfer(cut, "4px"))} paint={OBSIDIAN} />
      <Layer
        clip={band(chamfer(core, bezel), chamfer(core, inner))}
        paint={GOLD}
      />
      <Layer clip={shape(chamfer(core, inner))} paint={MOLTEN} />
      <svg
        aria-hidden="true"
        viewBox="0 0 200 60"
        preserveAspectRatio="none"
        className="pointer-events-none absolute -z-10 text-(color:--game-shine) drop-shadow-[0_0_3px_var(--game-ember-hot)]"
        style={{
          inset: inner,
          width: `calc(100% - 2 * ${inner})`,
          height: `calc(100% - 2 * ${inner})`,
          clipPath: shape(chamfer(core)),
        }}
        fill="none"
        stroke="currentColor"
        strokeOpacity={0.85}
        strokeWidth={1.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          vectorEffect="non-scaling-stroke"
          d="M2 48 L16 40 L24 44 L38 32 L46 35"
        />
        <path vectorEffect="non-scaling-stroke" d="M24 44 L30 56" />
        <path
          vectorEffect="non-scaling-stroke"
          d="M150 6 L162 15 L158 22 L174 30 L198 26"
        />
        <path vectorEffect="non-scaling-stroke" d="M162 15 L178 10" />
        <path vectorEffect="non-scaling-stroke" d="M120 58 L128 49 L140 52" />
        <path vectorEffect="non-scaling-stroke" d="M58 4 L66 12 L80 9" />
      </svg>
      <Runes
        names={["naudiz", "algiz"]}
        className="top-[0.55rem] left-[1.1rem] text-[0.7rem]"
      />
      <Runes
        names={["kaunan", "dagaz"]}
        className="top-[0.55rem] right-[1.1rem] text-[0.7rem]"
      />
      <Runes
        names={["raido", "gebo"]}
        className="bottom-[0.55rem] left-[1.1rem] text-[0.7rem]"
      />
      <Runes
        names={["gebo", "fehu"]}
        className="right-[1.1rem] bottom-[0.55rem] text-[0.7rem]"
      />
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

const pct = (n: number, of: number) => `${(n / of) * 100}%`;

/**
 * The scene: the designer's moonlit village, whole, filling the window
 * whatever its shape (cropped at the edges, never stretched), with the
 * mockup's coins and skull on its ground. They are placed on the picture's
 * own grid, so they stay on the same spot of ground at any size. It stays put
 * while the page scrolls, and catches no clicks.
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
          className="absolute top-1/2 left-1/2 aspect-video w-[max(100cqw,calc(100cqh*16/9))] -translate-x-1/2 -translate-y-1/2"
          style={{ background: NIGHT }}
        >
          <Art
            url={art("scene")}
            className="absolute inset-0 size-full object-cover select-none"
          />
          {PROPS.map(({ name, x, y, w }) => (
            <Art
              key={name}
              url={art(name)}
              className="absolute select-none"
              style={{
                left: pct(x, PLATE.w),
                top: pct(y, PLATE.h),
                width: pct(w, PLATE.w),
              }}
            />
          ))}
        </div>
      </div>
      {children}
    </section>
  );
}
