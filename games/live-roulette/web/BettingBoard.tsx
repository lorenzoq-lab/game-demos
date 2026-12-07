// The flat betting board: the European layout drawn in 2D. Click a number, a
// line between numbers, or an outside box to put the selected chip there;
// right-click to take one back. Hovering shows which numbers a bet covers.
// Ported from roulette-demo's BettingBoard.tsx.
import { useState } from "react";
import type { PanelProps } from "@casino/sdk-additions/panel";
import type { BetSpot, Bets } from "../rules/wheel";
import { Chip, chipColor } from "./Chip";
import { makeLayout } from "./geometry/layout";
import { Coverage, HitTargets, PrintedLayout, WinningMark } from "./LayoutArt";
import { betCaption, compactChips, defs, slot, url } from "./paint";

/** The flat board's proportions, in SVG units. */
export const BOARD_LAYOUT = makeLayout({
  cellW: 60,
  cellH: 64,
  zeroW: 60,
  columnW: 60,
  boxH: 46,
});
const PAD = 8;
const CHIP_R = 15;

/** Width over height of the board as drawn. */
export const BOARD_ASPECT =
  (BOARD_LAYOUT.width + 2 * PAD) / (BOARD_LAYOUT.height + 2 * PAD);

/** A finished round, shown on the layout until the next chip goes down. */
export interface Review {
  bets: Bets;
  result: number;
  winners: readonly string[];
}

export function BettingBoard({
  bets,
  review,
  disabled,
  message,
  t,
  onPlace,
  onRemove,
}: {
  bets: Bets;
  review: Review | null;
  disabled: boolean;
  /** Replaces the hint line, e.g. to say a chip couldn't be afforded. */
  message: string | null;
  t: PanelProps["t"];
  onPlace: (spot: BetSpot) => void;
  onRemove: (spot: BetSpot) => void;
}) {
  const layout = BOARD_LAYOUT;
  const [hovered, setHovered] = useState<BetSpot | null>(null);
  const spot = disabled ? null : hovered;
  const shownBets = review?.bets ?? bets;
  const caption =
    message ?? betCaption(t, spot, spot ? (bets[spot.id] ?? 0) : 0);
  const { width, height } = layout;

  return (
    <div className="flex flex-col gap-1.5" data-testid="live-roulette.board">
      <div className="flex h-5 items-center justify-between gap-4 px-1 font-display text-[0.68rem] tracking-[0.2em] whitespace-nowrap uppercase">
        <span className="text-(color:--game-gold)/75">
          {t("live-roulette.board.kind")}
        </span>
        <span
          aria-live="polite"
          className={
            message ? "text-danger" : "text-(color:--game-gold-bright)"
          }
        >
          {caption}
        </span>
      </div>

      <svg
        viewBox={`${-PAD} ${-PAD} ${width + 2 * PAD} ${height + 2 * PAD}`}
        className="block w-full select-none"
        role="group"
        aria-label={t("live-roulette.board")}
        onContextMenu={(e) => e.preventDefault()}
      >
        <rect
          x={-PAD}
          y={-PAD}
          width={width + 2 * PAD}
          height={height + 2 * PAD}
          rx={12}
          fill={url(defs.felt)}
        />
        <PrintedLayout layout={layout} look="board" t={t} />
        <Coverage layout={layout} spot={spot} />
        {review && <WinningMark layout={layout} n={review.result} />}

        {Object.entries(shownBets).map(([id, amount]) => {
          const shape = layout.shapeById.get(id);
          if (!shape) return null;
          const won = review?.winners.includes(id);
          return (
            <g
              key={id}
              pointerEvents="none"
              opacity={review && !won ? 0.35 : 1}
              filter={url(defs.shadow)}
            >
              {won && (
                <circle
                  cx={shape.cx}
                  cy={shape.cy}
                  r={CHIP_R + 4}
                  fill="none"
                  style={{ stroke: slot("gold-bright") }}
                  strokeWidth={2.5}
                />
              )}
              <Chip
                cx={shape.cx}
                cy={shape.cy}
                r={CHIP_R}
                color={chipColor(amount)}
              />
              <text
                x={shape.cx}
                y={shape.cy}
                dy="0.36em"
                textAnchor="middle"
                fontSize={10.5}
                fontWeight={800}
                style={{ fill: slot("ivory"), stroke: slot("shade") }}
                strokeOpacity={0.55}
                strokeWidth={2.5}
                paintOrder="stroke"
              >
                {compactChips(amount)}
              </text>
            </g>
          );
        })}

        <HitTargets
          layout={layout}
          disabled={disabled}
          keyboard
          t={t}
          onPlace={onPlace}
          onRemove={onRemove}
          onHover={setHovered}
        />
      </svg>
    </div>
  );
}
