// Casino chips: seen from above on the board and in the chip picker, coloured
// by value from the skin's chip slots. Ported from roulette-demo's theme
// Chip and ChipButton.
import { slot, mix } from "./paint";

const CHIP_COLORS: [value: number, color: string][] = [
  [500, "chip-purple"],
  [100, "chip-black"],
  [25, "chip-green"],
  [5, "chip-red"],
];

/** The colour slot of the largest standard chip that fits in `amount`. */
export function chipColor(amount: number): string {
  return CHIP_COLORS.find(([value]) => amount >= value)?.[1] ?? "chip-blue";
}

/** A chip's face and its darker edge. */
export const chipPaint = (color: string): { face: string; edge: string } => ({
  face: slot(color),
  edge: mix(color, 55),
});

/** A chip seen from above, centred on (cx, cy). */
export function Chip({
  cx,
  cy,
  r,
  color,
  label,
}: {
  cx: number;
  cy: number;
  r: number;
  color: string;
  label?: string;
}) {
  const { face, edge } = chipPaint(color);
  const stripeR = r * 0.86;
  const stripeDash = (2 * Math.PI * stripeR) / 12;
  return (
    <g>
      <circle
        cx={cx}
        cy={cy}
        r={r}
        style={{ fill: face, stroke: edge }}
        strokeWidth={r * 0.06}
      />
      <circle
        cx={cx}
        cy={cy}
        r={stripeR}
        fill="none"
        style={{ stroke: slot("ivory") }}
        strokeWidth={r * 0.2}
        strokeDasharray={`${stripeDash} ${stripeDash}`}
      />
      <circle
        cx={cx}
        cy={cy}
        r={r * 0.6}
        style={{ fill: face, stroke: slot("gold") }}
        strokeWidth={r * 0.05}
        strokeDasharray={`${r * 0.12} ${r * 0.08}`}
      />
      {label && (
        <text
          x={cx}
          y={cy}
          dy="0.35em"
          fontSize={r * 0.55}
          fontWeight={700}
          textAnchor="middle"
          style={{ fill: slot("ivory") }}
          className="font-display"
        >
          {label}
        </text>
      )}
    </g>
  );
}

export function ChipButton({
  value,
  label,
  selected,
  disabled,
  onClick,
}: {
  value: number;
  /** Accessible name, e.g. "25 chip". */
  label: string;
  selected: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={`rounded-full transition-transform outline-none hover:-translate-y-1 focus-visible:ring-2 focus-visible:ring-(color:--game-gold) disabled:pointer-events-none disabled:opacity-35 ${
        selected
          ? "-translate-y-1.5 ring-2 ring-(color:--game-gold-bright) ring-offset-2 ring-offset-(color:--game-ink) hover:-translate-y-1.5"
          : ""
      }`}
      data-testid={`live-roulette.chip.${value}`}
    >
      <svg viewBox="0 0 64 64" className="size-11">
        <Chip
          cx={32}
          cy={32}
          r={30}
          color={chipColor(value)}
          label={String(value)}
        />
      </svg>
    </button>
  );
}
