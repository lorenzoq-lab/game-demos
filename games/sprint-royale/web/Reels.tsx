"use client";
// The five reels: the bed, each lane, its three symbols, and while a spin
// lands, a strip of symbols scrolling onto the result (slots-demo's reel
// grid, column and tile).
import { useLayoutEffect, useMemo, useRef } from "react";
import type { Cell } from "../rules/slots";
import { SYMBOL_IDS, SYMBOL_KIND, type SymbolId } from "../rules/symbols";
import { reelStopDuration } from "./config";
import { layout, symbolInset, uiScale } from "./layout";
import { Art, UiImage, useGameSession } from "./session";
import { scaleSprite, symbolSlot, ui, type UiSprite } from "./sprites";

const labelBadge: Partial<Record<SymbolId, UiSprite>> = {
  wild: ui.badges.wild,
  scatter: ui.badges.scatter,
  bonus: ui.badges.bonus,
};

function SymbolTile({
  symbol,
  highlighted = false,
}: {
  symbol: SymbolId;
  highlighted?: boolean;
}) {
  const { t } = useGameSession();
  const badge = labelBadge[symbol];
  const showHalo = highlighted && SYMBOL_KIND[symbol] === "special";
  return (
    <div
      data-symbol-id={symbol}
      data-symbol-winning={highlighted || undefined}
      className="relative h-full min-h-0"
    >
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
}: {
  reelNumber: number;
  symbolIds: readonly SymbolId[];
  highlightedRows: readonly number[];
}) {
  const index = reelNumber - 1;
  const slot = layout.slots[index]!;
  const art = layout.laneArt[index]!;
  const { state, actions, t } = useGameSession();
  const spin = state.spin;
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
  const stripSymbols = useMemo(
    () =>
      spin
        ? [
            ...(spin.from[index] ?? []),
            ...Array.from(
              { length: 18 },
              (_, position) =>
                SYMBOL_IDS[(position * 3 + index) % SYMBOL_IDS.length]!
            ),
            ...spin.result[index]!,
          ]
        : [],
    [spin, index]
  );

  useLayoutEffect(() => {
    const element = strip.current;
    if (!spin || !spinning || !element) return;
    let disposed = false;
    // The rendered row height: rounding each row would leave the landing
    // column slightly off the stationary grid.
    const first = element.children[0];
    const rowHeight = first ? parseFloat(getComputedStyle(first).height) : 0;
    const distance = (stripSymbols.length - 3) * rowHeight;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const animation = element.animate(
      [
        { transform: "translateY(0)" },
        { transform: `translateY(${-distance * (reduced ? 0 : 1)}px)` },
      ],
      {
        id: `reel:${spin.id}:${index}`,
        duration: reelStopDuration(spin.turbo, index),
        easing: "cubic-bezier(.12,.65,.2,1)",
        fill: "forwards",
      }
    );
    const complete = () => {
      if (disposed) return;
      actions.reelStopped(spin.id, index);
    };
    animation.onfinish = complete;
    animation.oncancel = complete;
    return () => {
      disposed = true;
      animation.onfinish = null;
      animation.oncancel = null;
      animation.cancel();
    };
  }, [spin, spinning, index, slot.height, stripSymbols.length, actions]);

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
        className="pointer-events-none absolute"
        style={{ left: art.x - slot.x, top: art.y - slot.y }}
      >
        <UiImage
          sprite={scaleSprite(ui.reels.lane, art.width / ui.reels.lane.width)}
        />
      </div>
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
}: {
  reels: readonly (readonly SymbolId[])[];
  highlights: readonly Cell[];
  dimmed?: boolean;
}) {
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
      {reels.map((symbolIds, index) => (
        <ReelColumn
          key={index}
          reelNumber={index + 1}
          symbolIds={symbolIds}
          highlightedRows={highlights
            .filter((cell) => cell.reel === index)
            .map((cell) => cell.row)}
        />
      ))}
    </div>
  );
}
