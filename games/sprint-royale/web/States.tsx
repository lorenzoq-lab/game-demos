"use client";
// What shows over the reels after a spin: the live win highlights, and the
// layered Big Win, Bonus and Free Spins artwork with its HTML lettering
// (slots-demo's state components). One state at a time: the last one fades
// out before the next one enters.
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { LineWin } from "../rules/slots";
import { fitAmountText, type AmountTextFit } from "./format";
import { box, cellRect, layout, type Rect } from "./layout";
import {
  gameStateText,
  type GameStateText,
  type Presentation,
  type VisualStateId,
} from "./presentations";
import { ReelGrid } from "./Reels";
import { Art, useGameSession } from "./session";
import {
  layerName,
  stateArtwork,
  stateCanvas,
  ui,
  type UiSprite,
} from "./sprites";

/**
 * The state artwork's 1000×640 canvas over the reels: measured from the
 * winning SVG's lanes, so every layer lands with the same rectangle.
 */
const source = {
  firstLaneX: 33.2156368221942,
  firstLaneY: 87.22572509457757,
  pitch: 188.17250945775535,
};
const scale = (layout.slots[1]!.x - layout.slots[0]!.x) / source.pitch;
export const gameStateRect: Rect = {
  x: layout.slots[0]!.x - source.firstLaneX * scale,
  y: layout.slots[0]!.y - source.firstLaneY * scale,
  width: stateCanvas.width * scale,
  height: stateCanvas.height * scale,
};

/** Shows one state at a time, finishing the last one's exit first. */
function usePresentationTransition(presentation: Presentation) {
  const [frame, setFrame] = useState({
    current: presentation,
    requested: presentation,
    phase: "enter" as "enter" | "exit",
    revision: 0,
  });
  if (frame.requested !== presentation) {
    const changingState = frame.requested.id !== presentation.id;
    setFrame({
      ...frame,
      requested: presentation,
      current:
        !changingState && frame.phase === "enter"
          ? presentation
          : frame.current,
      phase: changingState ? "exit" : frame.phase,
    });
  }
  useEffect(() => {
    if (frame.phase !== "exit") return;
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const timer = window.setTimeout(
      () => {
        setFrame((previous) => ({
          ...previous,
          current: previous.requested,
          phase: "enter",
          revision: previous.revision + 1,
        }));
      },
      reducedMotion ? 0 : 180
    );
    return () => window.clearTimeout(timer);
  }, [frame.phase, frame.requested]);
  return frame;
}

type StateLayer = { sprite: UiSprite; opacity?: number };

/** Full-canvas layers sharing one box; the lettering is HTML above them. */
function LayeredState({
  layers,
  children,
  label,
  zIndex = 17,
  state,
}: {
  layers: readonly StateLayer[];
  children?: ReactNode;
  label?: string;
  zIndex?: number;
  state: VisualStateId;
}) {
  return (
    <div
      role={label ? "status" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className="sprint-state-artwork pointer-events-none"
      data-state-composition
      data-visual-state={state}
      style={{
        ...box(gameStateRect, zIndex),
        aspectRatio: "1000 / 640",
        containerType: "inline-size",
      }}
    >
      {layers.map(({ sprite, opacity = 1 }) => (
        <Art
          key={sprite.slot}
          slot={sprite.slot}
          width={stateCanvas.width}
          height={stateCanvas.height}
          loading="eager"
          data-state-layer={layerName(sprite)}
          className="sprint-state-layer absolute inset-0 h-full w-full max-w-none"
          style={{ opacity, "--layer-opacity": opacity } as CSSProperties}
        />
      ))}
      {children}
    </div>
  );
}

function StateText({
  text,
  y,
  height,
  size,
  tone = "gold",
  italic = false,
  animation,
}: {
  text?: string;
  /** Position and type size on the shared 1000×640 canvas. */
  y: number;
  height: number;
  size: number;
  tone?: "gold" | "white";
  italic?: boolean;
  animation?: "title" | "activation";
}) {
  if (!text) return null;
  return (
    <p
      data-state-text
      data-state-text-animation={animation}
      className={`sprint-state-text ${tone === "gold" ? "sprint-state-gold" : "sprint-state-white"}`}
      style={{
        top: `${y / 6.4}%`,
        height: `${height / 6.4}%`,
        fontSize: `${size / 10}cqw`,
        fontStyle: italic ? "italic" : "normal",
      }}
    >
      {text}
    </p>
  );
}

/** A fixed text box; only the type size follows the amount's length. */
function AmountText({
  amount,
  x,
  y,
  height,
  fit,
}: {
  amount: number;
  x: number;
  y: number;
  height: number;
  fit: AmountTextFit;
}) {
  const { text, size } = fitAmountText(amount, fit);
  return (
    <p
      data-win-amount
      data-min-font-size={fit.minSize}
      data-max-font-size={fit.maxSize}
      className="sprint-state-text sprint-state-gold sprint-state-amount"
      style={{
        left: `${x / 10}%`,
        width: `${fit.width / 10}%`,
        top: `${y / 6.4}%`,
        height: `${height / 6.4}%`,
        fontSize: `${size / 10}cqw`,
      }}
    >
      <span>{text}</span>
    </p>
  );
}

function BigWinState({
  text,
  amount,
}: {
  text: GameStateText;
  amount: number;
}) {
  return (
    <LayeredState
      state="big-win"
      layers={stateArtwork.bigWin.map((sprite) => ({ sprite }))}
      label={text.title}
    >
      <StateText
        text={text.title}
        y={205}
        height={150}
        size={112}
        italic
        animation="title"
      />
      <AmountText
        amount={amount}
        x={250}
        y={378}
        height={116}
        fit={{ width: 500, minSize: 56, maxSize: 104 }}
      />
      <StateText
        text={text.subtitle ?? text.message}
        y={500}
        height={38}
        size={27}
        tone="white"
      />
    </LayeredState>
  );
}

function BonusState({ text }: { text: GameStateText }) {
  return (
    <LayeredState
      state="bonus"
      layers={stateArtwork.bonus.map((sprite) => ({ sprite }))}
      label={[text.title, text.subtitle, text.message]
        .filter(Boolean)
        .join(" ")}
    >
      <StateText
        text={text.title}
        y={210}
        height={155}
        size={120}
        italic
        animation="title"
      />
      <StateText
        text={text.subtitle}
        y={406}
        height={60}
        size={42}
        tone="white"
      />
      <StateText text={text.message} y={475} height={55} size={38} />
    </LayeredState>
  );
}

function FreeSpinsState({ text }: { text: GameStateText }) {
  return (
    <LayeredState
      state="free-spins"
      layers={stateArtwork.freeSpins.map((sprite) => ({ sprite }))}
      label={[text.title, text.message, text.subtitle]
        .filter(Boolean)
        .join(" ")}
    >
      <StateText
        text={text.title}
        y={185}
        height={132}
        size={89}
        italic
        animation="title"
      />
      <StateText
        text={text.message}
        y={322}
        height={155}
        size={152}
        animation="activation"
      />
      <StateText
        text={text.subtitle}
        y={472}
        height={45}
        size={29}
        tone="white"
        animation="activation"
      />
    </LayeredState>
  );
}

/** The development preview's complete winning composition. */
function WinningState() {
  const artwork = stateArtwork.winning;
  return (
    <LayeredState
      zIndex={16}
      state="winning"
      layers={[
        // The composite includes the rims, outlines and streak: blend its glow
        // with the single layers rather than doubling their ink.
        { sprite: artwork.highlights, opacity: 0.35 },
        { sprite: artwork.rims, opacity: 0.65 },
        { sprite: artwork.streak, opacity: 0.65 },
        { sprite: artwork.outlines, opacity: 0.65 },
      ]}
    />
  );
}

/** A live result: rims, cell outlines and line streaks from single sprites. */
function WinningEffects({ wins }: { wins: readonly LineWin[] }) {
  const cells = new Map(
    wins.flatMap((win) =>
      win.cells.map((cell) => [`${cell.reel}:${cell.row}`, cell] as const)
    )
  );
  const reels = new Set([...cells.values()].map((cell) => cell.reel));
  return (
    <div
      className="sprint-state-artwork pointer-events-none absolute inset-0"
      data-visual-state="winning"
      data-live-winning-effects
    >
      {[...reels].map((index) => {
        const lane = layout.laneArt[index]!;
        return (
          <Art
            key={`rim-${index}`}
            className="sprint-state-layer"
            slot={ui.effects.reelRim.slot}
            width={ui.effects.reelRim.width}
            height={ui.effects.reelRim.height}
            data-state-layer="lane-rims"
            style={{
              position: "absolute",
              left: lane.x,
              top: lane.y,
              width: lane.width,
              height: lane.height,
            }}
          />
        );
      })}
      {[...cells.entries()].map(([key, cell]) => {
        const rect = cellRect(cell.reel, cell.row);
        // The gold border measured inside the 229×208 sprite canvas.
        const s = Math.min(rect.width / 181, rect.height / 158);
        return (
          <Art
            key={key}
            className="sprint-state-layer"
            slot={ui.effects.cellOutline.slot}
            width={229}
            height={208}
            data-winning-cell={key}
            data-state-layer="cell-outlines"
            style={{
              position: "absolute",
              left: rect.x + rect.width / 2 - 113.75 * s,
              top: rect.y + rect.height / 2 - 103.25 * s,
              width: 229 * s,
              height: 208 * s,
            }}
          />
        );
      })}
      {wins.map((win) =>
        win.cells.slice(1).map((cell, index) => {
          const previous = win.cells[index]!;
          const from = cellRect(previous.reel, previous.row);
          const to = cellRect(cell.reel, cell.row);
          const dx = to.x - from.x;
          const dy = to.y - from.y;
          // The straight streak, repeated between neighbouring cells; each
          // whole canvas is rotated, so diagonal lines would work too.
          const s = Math.hypot(dx, dy) / 484;
          return (
            <div
              key={`${win.lineId}-${index}`}
              data-winning-line={win.lineId}
              style={{
                position: "absolute",
                left: from.x + from.width / 2,
                top: from.y + from.height / 2,
                transform: `rotate(${Math.atan2(dy, dx)}rad)`,
                transformOrigin: "0 0",
              }}
            >
              <Art
                className="sprint-state-layer"
                slot={ui.effects.winningLine.slot}
                width={605}
                height={208}
                data-state-layer="row-streak"
                style={{
                  position: "absolute",
                  maxWidth: "none",
                  left: -60 * s,
                  top: -104 * s,
                  width: 605 * s,
                  height: 208 * s,
                }}
              />
            </div>
          );
        })
      )}
    </div>
  );
}

function GameStateRenderer({ presentation }: { presentation: Presentation }) {
  const { t } = useGameSession();
  if (presentation.id === "base") return null;
  if (presentation.id === "winning")
    return presentation.gameplay ? (
      <WinningEffects wins={presentation.winningLines ?? []} />
    ) : (
      <WinningState />
    );
  const text = gameStateText(t, presentation.id, {
    amount: presentation.win,
    count:
      presentation.overlay === "free-spins"
        ? presentation.freeSpins
        : undefined,
  });
  switch (presentation.id) {
    case "big-win":
      return <BigWinState text={text} amount={presentation.win} />;
    case "bonus":
      return <BonusState text={text} />;
    case "free-spins":
      return <FreeSpinsState text={text} />;
  }
}

/**
 * The reels and the state above them, in step: the cabinet and its status
 * stay outside the transition, and a state's entrance restarts each time.
 */
export function ReelPresentation({
  presentation,
}: {
  presentation: Presentation;
}) {
  const { current, phase, revision } = usePresentationTransition(presentation);
  const { state } = useGameSession();
  const bonusOpen = state.bonus !== null && state.bonus.phase !== "activation";
  return (
    <>
      <ReelGrid
        reels={presentation.gameplay ? presentation.reels : current.reels}
        highlights={state.spin ? [] : current.highlights}
        dimmed={!state.spin && current.overlay !== "none"}
      />
      <div
        key={`${current.id}-${revision}`}
        data-state-transition={current.id}
        data-phase={phase}
        className="sprint-state-transition pointer-events-none absolute inset-0 z-[16]"
      >
        {state.spin || bonusOpen ? null : (
          <GameStateRenderer presentation={current} />
        )}
      </div>
    </>
  );
}
