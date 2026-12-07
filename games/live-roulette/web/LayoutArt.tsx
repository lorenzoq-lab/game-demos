// Drawing for the betting layout, shared by the flat board and the layout
// drawn on the filmed table. Everything is in the layout's own units (see
// geometry/layout.ts). Ported from roulette-demo's LayoutArt.tsx.
import type { PanelProps } from "@casino/sdk-additions/panel";
import { PAYS, pocketColor, type BetSpot } from "../rules/wheel";
import { inKeyboardOrder, type Layout, type Rect } from "./geometry/layout";
import { betLabel, defs, slot, url } from "./paint";

/** "board": crisp, inset tiles. "table": full cells, printed-on-felt colours. */
export type LayoutLook = "board" | "table";

const LOOKS = {
  board: {
    line: "gold",
    lineWidth: 1.5,
    red: "pocket-red",
    black: "pocket-black",
    green: "pocket-green",
    number: "ivory",
    text: "gold-bright",
    inset: 4,
  },
  // Sampled from the dealer footage, so the drawn layout sits in with the felt.
  table: {
    line: "print-line",
    lineWidth: 2.4,
    red: "print-red",
    black: "print-black",
    green: "print-green",
    number: "print-number",
    text: "print-text",
    inset: 0,
  },
} as const;

export function PrintedLayout({
  layout,
  look,
  t,
}: {
  layout: Layout;
  look: LayoutLook;
  t: PanelProps["t"];
}) {
  const s = LOOKS[look];
  const line = { stroke: slot(s.line) };
  const { cellW, cellH, zeroW } = layout.size;
  const small = Math.min(cellW, cellH);
  return (
    <g>
      <polygon
        points={layout.zeroPoints}
        style={{ ...line, fill: slot(s.green) }}
        strokeWidth={s.lineWidth}
      />
      <text
        x={zeroW * 0.56}
        y={layout.grid.h / 2}
        dy="0.35em"
        textAnchor="middle"
        fontSize={small * 0.4}
        fontWeight={700}
        style={{ fill: slot(s.number) }}
        className="font-display"
      >
        0
      </text>
      {Array.from({ length: 36 }, (_, i) => i + 1).map((n) => {
        const r = layout.cellOf(n);
        const fill = slot(pocketColor(n) === "red" ? s.red : s.black);
        return (
          <g key={n}>
            {s.inset > 0 ? (
              <>
                <rect
                  {...rectProps(r)}
                  fill="none"
                  style={line}
                  strokeWidth={s.lineWidth}
                />
                <rect
                  {...rectProps(inset(r, s.inset))}
                  rx={4}
                  style={{ fill }}
                />
              </>
            ) : (
              <rect
                {...rectProps(r)}
                style={{ ...line, fill }}
                strokeWidth={s.lineWidth}
              />
            )}
            <text
              x={r.x + r.w / 2}
              y={r.y + r.h / 2}
              dy="0.35em"
              textAnchor="middle"
              fontSize={small * 0.35}
              fontWeight={700}
              style={{ fill: slot(s.number) }}
              className="font-display"
            >
              {n}
            </text>
          </g>
        );
      })}
      {[...layout.outside].map(([id, box]) => (
        <g key={id}>
          <rect
            {...rectProps(box)}
            fill="none"
            style={line}
            strokeWidth={s.lineWidth}
          />
          {id === "red" || id === "black" ? (
            <polygon
              points={diamond(box)}
              style={{
                fill: slot(id === "red" ? s.red : s.black),
                stroke: slot(s.text),
              }}
              strokeWidth={1}
            />
          ) : (
            <text
              x={box.x + box.w / 2}
              y={box.y + box.h / 2}
              dy="0.35em"
              textAnchor="middle"
              fontSize={small * (id.startsWith("column") ? 0.22 : 0.25)}
              fontWeight={700}
              letterSpacing={1}
              style={{ fill: slot(s.text) }}
              className="font-display"
            >
              {t(
                `live-roulette.print.${id.startsWith("column") ? "column" : id}`
              )}
            </text>
          )}
        </g>
      ))}
    </g>
  );
}

/** Lights up the numbers (and outside box) a bet covers. */
export function Coverage({
  layout,
  spot,
}: {
  layout: Layout;
  spot: BetSpot | null;
}) {
  if (!spot) return null;
  const box = layout.outside.get(spot.id);
  return (
    <g pointerEvents="none" style={{ fill: slot("ivory") }} opacity={0.3}>
      {spot.numbers.map((n) =>
        n === 0 ? (
          <polygon key={n} points={layout.zeroPoints} />
        ) : (
          <rect key={n} {...rectProps(layout.cellOf(n))} rx={4} />
        )
      )}
      {box && <rect {...rectProps(box)} />}
    </g>
  );
}

/** Glowing outline on the winning number. */
export function WinningMark({ layout, n }: { layout: Layout; n: number }) {
  const common = {
    fill: "none",
    style: { stroke: slot("gold-bright") },
    strokeWidth: 4,
    filter: url(defs.glow),
    pointerEvents: "none",
    className: "animate-pulse",
  } as const;
  return n === 0 ? (
    <polygon points={layout.zeroPoints} {...common} />
  ) : (
    <rect {...rectProps(layout.cellOf(n))} rx={4} {...common} />
  );
}

/**
 * Invisible click areas, one per bet: click to place the selected chip,
 * right-click to take one back. With `keyboard`, single numbers and outside
 * bets are also buttons in the Tab order.
 */
export function HitTargets({
  layout,
  disabled,
  keyboard,
  t,
  onPlace,
  onRemove,
  onHover,
}: {
  layout: Layout;
  disabled: boolean;
  keyboard: boolean;
  t: PanelProps["t"];
  onPlace: (spot: BetSpot) => void;
  onRemove: (spot: BetSpot) => void;
  onHover: (spot: BetSpot | null) => void;
}) {
  return (
    <g pointerEvents={disabled ? "none" : undefined}>
      {layout.shapes.map(({ spot, hit }) => {
        const button = keyboard && !disabled && inKeyboardOrder(spot);
        return (
          <rect
            key={spot.id}
            data-spot={spot.id}
            {...rectProps(hit)}
            rx={3}
            fill="transparent"
            strokeWidth={2.5}
            className="cursor-pointer outline-none focus-visible:stroke-(color:--game-gold-bright)"
            role={button ? "button" : undefined}
            tabIndex={button ? 0 : undefined}
            aria-label={
              button
                ? t("live-roulette.board.spot", {
                    bet: betLabel(t, spot),
                    pays: PAYS[spot.kind],
                  })
                : undefined
            }
            aria-hidden={button ? undefined : true}
            // Clicks don't take focus, so Enter still spins afterwards.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onPlace(spot)}
            onContextMenu={(e) => {
              e.preventDefault();
              onRemove(spot);
            }}
            onPointerEnter={() => onHover(spot)}
            onPointerLeave={() => onHover(null)}
            onFocus={() => onHover(spot)}
            onBlur={() => onHover(null)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onPlace(spot);
              } else if (e.key === "Backspace" || e.key === "Delete") {
                e.preventDefault();
                e.stopPropagation();
                onRemove(spot);
              }
            }}
          />
        );
      })}
    </g>
  );
}

export const rectProps = ({ x, y, w, h }: Rect) => ({
  x,
  y,
  width: w,
  height: h,
});

const inset = (r: Rect, by: number): Rect => ({
  x: r.x + by,
  y: r.y + by,
  w: r.w - 2 * by,
  h: r.h - 2 * by,
});

function diamond(box: Rect): string {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const rx = box.w * 0.22;
  const ry = box.h * 0.3;
  return [
    [cx - rx, cy],
    [cx, cy - ry],
    [cx + rx, cy],
    [cx, cy + ry],
  ]
    .map((point) => point.join(","))
    .join(" ");
}
