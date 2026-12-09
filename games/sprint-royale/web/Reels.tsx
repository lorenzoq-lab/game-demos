"use client";
// The five reels: the bed, each lane, its three symbols, and while a spin
// lands, a strip of symbols scrolling onto the result (slots-demo's reel
// grid, column and tile). Later reels loop at full speed before they slow,
// so each lands a beat after the last. A paid line's symbols get the
// three-reel impact or the long line's halo, and the rest dim.
import { useLayoutEffect, useMemo, useRef, type CSSProperties } from "react";
import type { Cell, LineWin } from "../rules/slots";
import { SYMBOL_IDS, SYMBOL_KIND, type SymbolId } from "../rules/symbols";
import { reelStopDelay, reelStopDuration } from "./config";
import { PaylineLightning, ThreeReelImpact } from "./Effects";
import { box, layout, symbolInset, uiScale } from "./layout";
import { Art, UiImage, useGameSession } from "./session";
import { scaleSprite, symbolSlot, ui, type UiSprite } from "./sprites";

const labelBadge: Partial<Record<SymbolId, UiSprite>> = {
  wild: ui.badges.wild,
  scatter: ui.badges.scatter,
  bonus: ui.badges.bonus,
};

const visibleRows = 3;
const stopEaseStart = { x: 0.12, y: 0.65 };
const stopEasing = `cubic-bezier(${stopEaseStart.x},${stopEaseStart.y},.2,1)`;

function SymbolTile({
  symbol,
  highlighted = false,
  concealed = false,
  threeReelMatch = false,
  longPaylineIndex,
  dimmedByMatch = false,
}: {
  symbol: SymbolId;
  highlighted?: boolean;
  /** Hidden while its burst plays in its place. */
  concealed?: boolean;
  threeReelMatch?: boolean;
  /** The reel of a four- or five-reel line's symbol, for its stagger. */
  longPaylineIndex?: number;
  dimmedByMatch?: boolean;
}) {
  const { t } = useGameSession();
  const badge = labelBadge[symbol];
  const longPaylineMatch = longPaylineIndex !== undefined;
  const showHalo =
    highlighted &&
    !threeReelMatch &&
    !longPaylineMatch &&
    SYMBOL_KIND[symbol] === "special";
  const style = {
    visibility: concealed ? "hidden" : undefined,
    "--long-payline-index": longPaylineIndex,
  } as CSSProperties;
  return (
    <div
      data-symbol-id={symbol}
      data-symbol-winning={highlighted || undefined}
      data-symbol-concealed={concealed || undefined}
      data-three-reel-match={threeReelMatch || undefined}
      data-dimmed-by-match={dimmedByMatch || undefined}
      data-long-payline-match={longPaylineMatch || undefined}
      style={style}
      className="relative h-full min-h-0"
    >
      {threeReelMatch ? <ThreeReelImpact /> : null}
      {longPaylineMatch ? (
        <span className="sprint-long-payline-halo" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      ) : null}
      {showHalo ? (
        <Art
          slot={ui.effects.halo.slot}
          width={ui.effects.halo.width}
          height={ui.effects.halo.height}
          className="pointer-events-none absolute top-1/2 left-1/2 z-0 max-w-none -translate-x-1/2 -translate-y-1/2"
          style={{ width: "112%", height: "auto" }}
        />
      ) : null}
      <div
        className="absolute z-[1]"
        style={{
          left: `${symbolInset.x * 100}%`,
          right: `${symbolInset.x * 100}%`,
          top: `${symbolInset.y * 100}%`,
          bottom: `${symbolInset.y * 100}%`,
        }}
      >
        <Art
          slot={symbolSlot(symbol)}
          alt={t(`sprint-royale.symbol.${symbol}`)}
          className="absolute inset-0 h-full w-full object-contain"
          data-symbol-art=""
        />
      </div>
      {badge ? (
        <div className="pointer-events-none absolute bottom-[5%] left-1/2 z-[2] -translate-x-1/2">
          <UiImage sprite={scaleSprite(badge, uiScale * 0.92)} />
        </div>
      ) : null}
    </div>
  );
}

function ReelColumn({
  reelNumber,
  symbolIds,
  highlightedRows,
  concealedRows = [],
  threeReelRows,
  longPaylineRows,
  threeReelWin,
}: {
  reelNumber: number;
  symbolIds: readonly SymbolId[];
  highlightedRows: readonly number[];
  concealedRows?: readonly number[];
  threeReelRows: readonly number[];
  longPaylineRows: readonly number[];
  threeReelWin: boolean;
}) {
  const index = reelNumber - 1;
  const slot = layout.slots[index]!;
  const { state, actions, t } = useGameSession();
  const spin = state.spin;
  const stopDelay = spin ? reelStopDelay(spin.turbo, index) : 0;
  const leadRows = stopDelay > 0 ? visibleRows * 2 : 0;
  const spinning = spin !== null && !state.stoppedReels.includes(index);
  const strip = useRef<HTMLDivElement>(null);
  const stationary = useRef<HTMLDivElement>(null);
  const wasSpinning = useRef(false);
  useLayoutEffect(() => {
    const landed = wasSpinning.current && !spinning;
    wasSpinning.current = spinning;
    const node = stationary.current;
    if (
      !landed ||
      !node ||
      document.hidden ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    // A cosmetic marker only; never part of landing or results.
    node.setAttribute("data-landed", "true");
    const timer = window.setTimeout(
      () => node.removeAttribute("data-landed"),
      650
    );
    return () => {
      clearTimeout(timer);
      node.removeAttribute("data-landed");
    };
  }, [spinning]);
  // Passing symbols scroll into the result's column; the stationary grid
  // takes that same column when the reel lands, so nothing swaps at the end.
  // A reel that loops first starts with a lead: its starting symbols and
  // three passing ones, repeated until it starts to slow.
  const stripSymbols = useMemo(() => {
    if (!spin) return [];
    const start = spin.from[index] ?? [];
    const filler = Array.from(
      { length: 18 },
      (_, position) => SYMBOL_IDS[(position * 3 + index) % SYMBOL_IDS.length]!
    );
    const lead = leadRows ? [...start, ...filler.slice(0, visibleRows)] : [];
    return [...lead, ...start, ...filler, ...spin.result[index]!];
  }, [spin, index, leadRows]);

  useLayoutEffect(() => {
    const element = strip.current;
    if (!spin || !spinning || !element) return;
    let disposed = false;
    // The rendered row height: rounding each row would leave the landing
    // column slightly off the stationary grid.
    const first = element.children[0];
    const rowHeight = first ? parseFloat(getComputedStyle(first).height) : 0;
    const leadDistance = leadRows * rowHeight;
    const stopDistance =
      (stripSymbols.length - leadRows - visibleRows) * rowHeight;
    const duration = reelStopDuration(spin.turbo, index);
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const translate = (distance: number) =>
      `translateY(${reduced ? 0 : -distance}px)`;
    // The loop shows the same three symbols the slowing strip starts on, in
    // whole turns at about its opening speed, so the two meet seamlessly.
    let lead: Animation | undefined;
    if (stopDelay > 0 && !reduced) {
      const startSpeed =
        (stopDistance / duration) * (stopEaseStart.y / stopEaseStart.x);
      const turns = Math.max(
        1,
        Math.round((stopDelay * startSpeed) / leadDistance)
      );
      lead = element.animate(
        [{ transform: translate(0) }, { transform: translate(leadDistance) }],
        { duration: stopDelay / turns, iterations: turns }
      );
    }
    const animation = element.animate(
      [
        { transform: translate(leadDistance) },
        { transform: translate(leadDistance + stopDistance) },
      ],
      {
        id: `reel:${spin.id}:${index}`,
        delay: stopDelay,
        duration,
        easing: stopEasing,
        fill: "forwards",
      }
    );
    animation.onfinish = () => {
      if (!disposed && animation.playState === "finished")
        actions.reelStopped(spin.id, index, "animation-finished");
    };
    animation.oncancel = () => {
      if (!disposed) actions.reelStopped(spin.id, index);
    };
    return () => {
      disposed = true;
      animation.onfinish = null;
      animation.oncancel = null;
      animation.cancel();
      lead?.cancel();
    };
  }, [
    spin,
    spinning,
    index,
    slot.height,
    stripSymbols.length,
    actions,
    leadRows,
    stopDelay,
  ]);

  return (
    <div
      role="group"
      aria-label={t("sprint-royale.reel", { n: reelNumber })}
      aria-busy={spinning}
      data-symbols={symbolIds.join(",")}
      className="absolute z-[15]"
      style={{
        left: slot.x,
        top: slot.y,
        width: slot.width,
        height: slot.height,
      }}
    >
      <div
        ref={stationary}
        data-reel-symbols
        className="absolute inset-0 grid grid-rows-3"
        style={{ visibility: spinning ? "hidden" : "visible" }}
      >
        {symbolIds.map((id, row) => (
          <SymbolTile
            key={`${id}-${row}`}
            symbol={id}
            highlighted={highlightedRows.includes(row)}
            concealed={!spin && concealedRows.includes(row)}
            threeReelMatch={threeReelRows.includes(row)}
            longPaylineIndex={longPaylineRows.includes(row) ? index : undefined}
            dimmedByMatch={threeReelWin && !highlightedRows.includes(row)}
          />
        ))}
      </div>
      {spinning ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div ref={strip} data-reel-strip style={{ willChange: "transform" }}>
            {stripSymbols.map((id, row) => (
              <div key={row} style={{ height: slot.height / 3 }}>
                <SymbolTile symbol={id} />
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function ReelGrid({
  reels,
  highlights,
  dimmed = false,
  concealedCells = [],
  threeReelCells = [],
  longPaylineWins = [],
}: {
  reels: readonly (readonly SymbolId[])[];
  highlights: readonly Cell[];
  dimmed?: boolean;
  concealedCells?: readonly Cell[];
  threeReelCells?: readonly Cell[];
  longPaylineWins?: readonly LineWin[];
}) {
  const longPaylineCells = longPaylineWins.flatMap((win) => win.cells);
  const rowsOn = (cells: readonly Cell[], reel: number) =>
    cells.filter((cell) => cell.reel === reel).map((cell) => cell.row);
  return (
    <div className={dimmed ? "opacity-45 saturate-50" : undefined}>
      <div
        className="pointer-events-none absolute z-[14]"
        style={{ left: layout.bed.x, top: layout.bed.y }}
      >
        <UiImage
          sprite={scaleSprite(
            ui.reels.bed,
            layout.bed.width / ui.reels.bed.width
          )}
        />
      </div>
      {layout.laneArt.map((art) => (
        <div key={art.x} className="pointer-events-none" style={box(art, 14)}>
          <UiImage
            sprite={scaleSprite(ui.reels.lane, art.width / ui.reels.lane.width)}
          />
        </div>
      ))}
      {/* The lightning shares the symbols' layer and paints before them. */}
      {longPaylineWins.map((win) => (
        <PaylineLightning key={win.lineId} win={win} />
      ))}
      {reels.map((symbolIds, index) => (
        <ReelColumn
          key={index}
          reelNumber={index + 1}
          symbolIds={symbolIds}
          highlightedRows={rowsOn(highlights, index)}
          concealedRows={rowsOn(concealedCells, index)}
          threeReelRows={rowsOn(threeReelCells, index)}
          longPaylineRows={rowsOn(longPaylineCells, index)}
          threeReelWin={threeReelCells.length > 0}
        />
      ))}
    </div>
  );
}
