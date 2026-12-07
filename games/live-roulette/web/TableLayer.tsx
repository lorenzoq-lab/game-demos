// Chips on the filmed table. A betting layout is drawn over the one in the
// footage, at one fixed placement, and chips stand on it in perspective. Laid
// out in video pixels; the stage scales it with the video. Ported from
// roulette-demo's TableLayer.tsx.
import { useId, useMemo, useState } from "react";
import type { PanelProps } from "@casino/sdk-additions/panel";
import type { BetSpot, Bets } from "../rules/wheel";
import type { Review } from "./BettingBoard";
import { chipColor, chipPaint } from "./Chip";
import { Coverage, HitTargets, PrintedLayout, WinningMark } from "./LayoutArt";
import { fadeTo, slot } from "./paint";
import type { FeltColors } from "./stage/dealerManifest";
import type { TablePlacement } from "./stage/tablePlacement";

/** Chip radius on the table, in layout units (a cell is 60). */
const CHIP_R = 20;
/** Chip thickness as a share of its on-screen width. */
const THICKNESS = 0.34;
const MAX_CHIPS_SHOWN = 10;
const DENOMINATIONS = [500, 100, 25, 5];

export function TableLayer({
  placement,
  bets,
  review,
  disabled,
  t,
  onPlace,
  onRemove,
  onHover,
}: {
  placement: TablePlacement;
  bets: Bets;
  /** A finished round: winning chips stay, the rest are cleared away. */
  review: Review | null;
  disabled: boolean;
  t: PanelProps["t"];
  onPlace: (spot: BetSpot) => void;
  onRemove: (spot: BetSpot) => void;
  onHover: (spot: BetSpot | null) => void;
}) {
  const id = useId();
  const [hovered, setHovered] = useState<BetSpot | null>(null);
  const { layout, discOnTable, feltPatch, flatTransform, feltColors } =
    placement;
  const { x, y, w, h } = placement.flatBox;
  const hover = (spot: BetSpot | null) => {
    setHovered(spot);
    onHover(spot);
  };

  const shown = review?.bets ?? bets;
  // Draw far stacks first, so nearer ones overlap them.
  const stacks = Object.entries(shown)
    .flatMap(([spotId, amount]) => {
      const shape = layout.shapeById.get(spotId);
      if (!shape) return [];
      const disc = discOnTable(shape.cx, shape.cy, CHIP_R);
      return [
        { spotId, amount, disc, won: !!review?.winners.includes(spotId) },
      ];
    })
    .sort((a, b) => a.disc.y - b.disc.y);

  let dolly = null;
  if (review) {
    const r = review.result;
    const cell = r === 0 ? null : layout.cellOf(r);
    const cx = cell ? cell.x + cell.w / 2 : layout.size.zeroW * 0.56;
    const cy = cell ? cell.y + cell.h / 2 : layout.grid.h / 2;
    dolly = discOnTable(cx, cy, 11);
  }

  return (
    <>
      {feltColors && (
        <FeltPatch
          outline={placement.feltOutline}
          colors={feltColors}
          width={placement.width}
          height={placement.height}
        />
      )}

      {/* The drawn layout, flat, laid onto the table by a perspective transform. */}
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{ width: w, height: h, transform: flatTransform }}
      >
        <svg
          width={w}
          height={h}
          viewBox={`${x} ${y} ${w} ${h}`}
          className="block overflow-visible select-none"
          onContextMenu={(e) => e.preventDefault()}
        >
          <defs>
            <filter
              id={`${id}-soft`}
              x="-10%"
              y="-10%"
              width="120%"
              height="120%"
            >
              <feGaussianBlur stdDeviation={9} />
            </filter>
            {/* An alpha mask: what shows is where the patch is opaque. */}
            <mask id={`${id}-patch`} style={{ maskType: "alpha" }}>
              <polygon
                points={feltPatch.map((pt) => pt.join(",")).join(" ")}
                style={{ fill: slot("shade") }}
                filter={`url(#${id}-soft)`}
              />
            </mask>
            {/* Brighter under the dealer's light, darker towards the edges. */}
            <radialGradient
              id={`${id}-felt`}
              cx="0.5"
              cy="0.05"
              r="0.75"
              gradientTransform="translate(0.5 0.05) scale(1 1.6) translate(-0.5 -0.05)"
            >
              <stop offset="0" style={{ stopColor: slot("table-felt") }} />
              <stop
                offset="0.55"
                style={{ stopColor: slot("table-felt-mid") }}
              />
              <stop offset="1" style={{ stopColor: slot("table-felt-deep") }} />
            </radialGradient>
          </defs>
          <g mask={`url(#${id}-patch)`}>
            {/* Without measured felt colours, a gradient stands in. */}
            {!feltColors && (
              <rect
                x={x}
                y={y}
                width={w}
                height={h}
                fill={`url(#${id}-felt)`}
              />
            )}
            {/* Slightly soft, like print on felt seen through the camera. */}
            <g style={{ filter: "blur(0.6px)" }} opacity={0.94}>
              <PrintedLayout layout={layout} look="table" t={t} />
            </g>
          </g>
          <Coverage layout={layout} spot={disabled ? null : hovered} />
          {review && <WinningMark layout={layout} n={review.result} />}
          <HitTargets
            layout={layout}
            disabled={disabled}
            keyboard={false}
            t={t}
            onPlace={onPlace}
            onRemove={onRemove}
            onHover={hover}
          />
        </svg>
      </div>

      {/* Chips stand up off the table, so they're drawn upright in video pixels. */}
      <svg
        viewBox={`0 0 ${placement.width} ${placement.height}`}
        className="pointer-events-none absolute inset-0 size-full"
        aria-hidden
      >
        <defs>
          <filter
            id={`${id}-shadow`}
            x="-50%"
            y="-50%"
            width="200%"
            height="200%"
          >
            <feGaussianBlur stdDeviation={2.5} />
          </filter>
        </defs>
        {stacks.map(({ spotId, amount, disc, won }) => (
          <ChipStackOnTable
            key={spotId}
            amount={amount}
            {...disc}
            shadow={`url(#${id}-shadow)`}
            state={review ? (won ? "won" : "lost") : "live"}
          />
        ))}
        {dolly && <Dolly {...dolly} shadow={`url(#${id}-shadow)`} />}
      </svg>
    </>
  );
}

/** Feathered edge of the felt patch, video pixels. */
const FELT_FEATHER_PX = 5;
/**
 * The filmed felt's grain, measured on the reference frame: brightness varies
 * about 1.5 levels over 1-2 px, and as much again over ~8 px, less in red.
 */
const GRAIN = [
  { frequency: 0.5, amount: 0.06 },
  { frequency: 0.08, amount: 0.07 },
];
const GRAIN_RED = 0.55;

/** The grid of felt colours (from the manifest) as an image, to be stretched smoothly. */
function feltImage({ cols, rows, colors }: FeltColors): string | null {
  const canvas = document.createElement("canvas");
  canvas.width = cols;
  canvas.height = rows;
  const g = canvas.getContext("2d");
  if (!g) return null;
  colors.forEach((color, i) => {
    g.fillStyle = color;
    g.fillRect(i % cols, Math.floor(i / cols), 1, 1);
  });
  return canvas.toDataURL();
}

/**
 * Felt to cover the printed layout: the filmed felt's own colours, its grain,
 * and a soft edge, so it can't be told from the footage around it.
 */
function FeltPatch({
  outline,
  colors,
  width,
  height,
}: {
  outline: readonly (readonly number[])[];
  colors: FeltColors;
  width: number;
  height: number;
}) {
  const id = useId();
  const href = useMemo(() => feltImage(colors), [colors]);
  if (!href) return null;
  const [x0, y0, x1, y1] = colors.box;
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="pointer-events-none absolute inset-0 size-full"
      aria-hidden
    >
      <defs>
        <filter id={`${id}-soft`} x="-5%" y="-5%" width="110%" height="110%">
          <feGaussianBlur stdDeviation={FELT_FEATHER_PX} />
        </filter>
        <mask id={`${id}-edge`} style={{ maskType: "alpha" }}>
          <polygon
            points={outline.map((pt) => pt.join(",")).join(" ")}
            style={{ fill: slot("shade") }}
            filter={`url(#${id}-soft)`}
          />
        </mask>
        {/* Noise centred on mid-grey, added to the felt in sRGB levels. */}
        <filter
          id={`${id}-grain`}
          x="0"
          y="0"
          width="100%"
          height="100%"
          colorInterpolationFilters="sRGB"
        >
          {GRAIN.map(({ frequency }, i) => (
            <feTurbulence
              key={`noise${i}`}
              type="fractalNoise"
              baseFrequency={frequency}
              numOctaves={2}
              seed={7 + i}
              result={`noise${i}`}
            />
          ))}
          {GRAIN.map((_, i) => (
            <feColorMatrix
              key={`grey${i}`}
              in={`noise${i}`}
              type="matrix"
              values={[
                [GRAIN_RED, 0, 0, 0, 0.5 - GRAIN_RED / 2],
                [1, 0, 0, 0, 0],
                [1, 0, 0, 0, 0],
                [0, 0, 0, 0, 1],
              ]
                .flat()
                .join(" ")}
              result={`grey${i}`}
            />
          ))}
          {GRAIN.map(({ amount }, i) => (
            <feComposite
              key={`add${i}`}
              in={i === 0 ? "SourceGraphic" : `grain${i - 1}`}
              in2={`grey${i}`}
              operator="arithmetic"
              k1={0}
              k2={1}
              k3={amount}
              k4={-amount / 2}
              result={`grain${i}`}
            />
          ))}
        </filter>
      </defs>
      <g mask={`url(#${id}-edge)`}>
        <image
          href={href}
          x={x0}
          y={y0}
          width={x1 - x0}
          height={y1 - y0}
          preserveAspectRatio="none"
          filter={`url(#${id}-grain)`}
        />
      </g>
    </svg>
  );
}

/** Splits an amount into standard chips, largest first (the bottom of the stack). */
function chipsFor(amount: number): number[] {
  const chips: number[] = [];
  let left = amount;
  for (const value of DENOMINATIONS) {
    while (left >= value && chips.length < MAX_CHIPS_SHOWN) {
      chips.push(value);
      left -= value;
    }
  }
  return chips.length ? chips : [amount];
}

function ChipStackOnTable({
  amount,
  x,
  y,
  rx,
  ry,
  shadow,
  state,
}: {
  amount: number;
  x: number;
  y: number;
  rx: number;
  ry: number;
  shadow: string;
  state: "live" | "won" | "lost";
}) {
  const chips = chipsFor(amount);
  const t = rx * THICKNESS * (ry / rx);
  const stripeR = 0.84;
  return (
    <g
      className={`transition-opacity duration-700 starting:opacity-0 ${
        state === "lost" ? "opacity-0" : ""
      }`}
    >
      <ellipse
        cx={x + rx * 0.12}
        cy={y + ry * 0.25}
        rx={rx * 1.1}
        ry={ry * 1.1}
        style={{ fill: fadeTo("shade", 0.5) }}
        filter={shadow}
      />
      {state === "won" && (
        <ellipse
          cx={x}
          cy={y}
          rx={rx * 1.35}
          ry={ry * 1.35}
          fill="none"
          style={{ stroke: slot("gold-bright") }}
          strokeWidth={1.6}
          className="animate-pulse"
        />
      )}
      {chips.map((value, i) => {
        const { face, edge } = chipPaint(chipColor(value));
        const cy = y - i * t;
        const dash = (Math.PI * (rx + ry) * stripeR) / 12;
        return (
          <g key={i}>
            <path
              d={`M${x - rx} ${cy} v${t} a${rx} ${ry} 0 0 0 ${rx * 2} 0 v${-t} Z`}
              style={{ fill: edge }}
            />
            {[-0.62, -0.1, 0.42].map((s) => (
              <rect
                key={s}
                x={x + s * rx}
                y={cy + ry * Math.sqrt(1 - s * s) - 0.2}
                width={rx * 0.16}
                height={t}
                style={{ fill: slot("ivory") }}
                opacity={0.8}
              />
            ))}
            <ellipse
              cx={x}
              cy={cy}
              rx={rx}
              ry={ry}
              style={{ fill: face, stroke: edge }}
              strokeWidth={0.6}
            />
            <ellipse
              cx={x}
              cy={cy}
              rx={rx * stripeR}
              ry={ry * stripeR}
              fill="none"
              style={{ stroke: slot("ivory") }}
              strokeWidth={ry * 0.22}
              strokeDasharray={`${dash} ${dash}`}
              opacity={0.9}
            />
            <ellipse
              cx={x}
              cy={cy}
              rx={rx * 0.55}
              ry={ry * 0.55}
              fill="none"
              style={{ stroke: slot("gold") }}
              strokeWidth={0.5}
            />
          </g>
        );
      })}
    </g>
  );
}

/** The marker the dealer stands on the winning number. */
function Dolly({
  x,
  y,
  rx,
  ry,
  shadow,
}: {
  x: number;
  y: number;
  rx: number;
  ry: number;
  shadow: string;
}) {
  const height = rx * 1.7;
  const top = y - height;
  return (
    <g className="transition-opacity duration-300 starting:opacity-0">
      <ellipse
        cx={x + rx * 0.2}
        cy={y + ry * 0.3}
        rx={rx * 1.2}
        ry={ry * 1.2}
        style={{ fill: fadeTo("shade", 0.55) }}
        filter={shadow}
      />
      <path
        d={`M${x - rx} ${top} V${y} a${rx} ${ry} 0 0 0 ${rx * 2} 0 V${top} Z`}
        style={{ fill: slot("ivory") }}
        opacity={0.92}
      />
      <path
        d={`M${x - rx * 0.55} ${top + ry} V${y + ry * 0.4}`}
        style={{ stroke: slot("ivory") }}
        strokeWidth={rx * 0.22}
        opacity={0.7}
      />
      <ellipse cx={x} cy={top} rx={rx} ry={ry} style={{ fill: slot("gold") }} />
      <ellipse
        cx={x}
        cy={top}
        rx={rx * 0.6}
        ry={ry * 0.6}
        style={{ fill: slot("gold-bright") }}
      />
    </g>
  );
}
