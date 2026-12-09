"use client";
// What shows over the reels after a spin: each paid line's ribbon and
// effects, the Scatter and Bonus bursts, the coin shower, and the layered
// Big Win, Bonus and Free Spins artwork with its HTML lettering (slots-demo's
// state components). One state at a time: the last one fades out before the
// next one enters.
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import type { Cell, LineWin } from "../rules/slots";
import { presentationExitMs, symbolBurstDelayMs } from "./config";
import {
  BigWinCoins,
  PaylineWinEffects,
  prepareSymbolBursts,
  SymbolBursts,
  useReducedMotion,
} from "./Effects";
import type { SymbolBurstCell, SymbolBurstEvent } from "./events";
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
export function usePresentationTransition(presentation: Presentation) {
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
      reducedMotion ? 0 : presentationExitMs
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
        fit={{ width: 500, maxSize: 104 }}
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

/** A live result: rims, cell outlines and line streaks from single sprites. */
function WinningEffects({
  wins,
  triggerCells = [],
}: {
  wins: readonly LineWin[];
  triggerCells?: readonly Cell[];
}) {
  const cells = new Map(
    [...wins.flatMap((win) => win.cells), ...triggerCells].map(
      (cell) => [`${cell.reel}:${cell.row}`, cell] as const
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
  // A live win shows its lines over the reels instead (ReelPresentation).
  if (presentation.id === "winning") return null;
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

type PopPhase = "line" | "delay" | "burst" | "complete";

/**
 * The reels and the state above them, in step: the cabinet and its status
 * stay outside the transition, and a state's entrance restarts each time.
 * A paid spin's line wins show their ribbons over the reels; a Free Spins or
 * Sprint Finish trigger outlines its symbols, then bursts them (each hidden
 * on the reel while its burst plays) before the feature's artwork enters.
 */
export function ReelPresentation({
  presentation,
  transition,
}: {
  presentation: Presentation;
  transition: ReturnType<typeof usePresentationTransition>;
}) {
  const { current, phase, revision } = transition;
  const {
    state,
    actions,
    symbolBurst,
    url,
    reportVisualReady,
    reportReelReveal,
  } = useGameSession();
  // The round's result sound waits until its board is on screen.
  useLayoutEffect(() => {
    if (state.reelSpinId !== null)
      reportReelReveal(actions, state.reelSpinId, state.stoppedReels);
  }, [actions, reportReelReveal, state.reelSpinId, state.stoppedReels]);
  const [coinVideoVisible, setCoinVideoVisible] = useState(false);
  const [completedLongWin, setCompletedLongWin] =
    useState<SymbolBurstEvent | null>(null);
  const reduced = useReducedMotion();
  const { paylineWins, threeReelWins, longPaylineWins, burstEvent } =
    useMemo(() => {
      const paylineWins =
        state.outcome?.wins.filter(
          (win) => win.amount > 0 && win.count >= 3 && win.count <= 5
        ) ?? [];
      return {
        paylineWins,
        threeReelWins: paylineWins.filter((win) => win.count === 3),
        longPaylineWins: paylineWins.filter((win) => win.count > 3),
        // Only a feature's triggering symbols burst.
        burstEvent: {
          ...symbolBurst,
          cells: symbolBurst.cells.filter(
            (cell) => cell.symbol === "scatter" || cell.symbol === "bonus"
          ),
        },
      };
    }, [state.outcome, symbolBurst]);
  const skipBursts = reduced || burstEvent.cells.length === 0;
  const [pop, setPop] = useState({
    event: symbolBurst,
    phase: "line" as PopPhase,
    concealed: [] as readonly SymbolBurstCell[],
  });
  const delay = useRef<{
    event: SymbolBurstEvent;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);
  if (pop.event !== symbolBurst)
    setPop({
      event: symbolBurst,
      phase: skipBursts ? "complete" : "line",
      concealed: [],
    });
  else if (skipBursts && (pop.phase !== "complete" || pop.concealed.length))
    setPop({ ...pop, phase: "complete", concealed: [] });
  const liveResult = !state.spin && symbolBurst.cells.length > 0;
  const presentingPop = liveResult && !skipBursts && pop.phase !== "complete";
  const showPaylineWin =
    liveResult &&
    paylineWins.length > 0 &&
    state.presentationId !== "base" &&
    (!state.bonus || state.bonus.phase === "activation");
  const longestPayline = longPaylineWins.some((win) => win.count === 5) ? 5 : 4;
  const presentingLongWin =
    showPaylineWin &&
    longPaylineWins.length > 0 &&
    !reduced &&
    completedLongWin !== symbolBurst;
  const presentingReelEffects = presentingPop || presentingLongWin;
  // Base on show with nothing still playing over the reels: the tutorial and
  // the testing tool wait for this before their next step.
  const visualReady =
    !state.spin &&
    current.id === "base" &&
    phase === "enter" &&
    !presentingReelEffects &&
    !coinVideoVisible;
  useLayoutEffect(() => {
    reportVisualReady(actions, visualReady);
  }, [actions, reportVisualReady, visualReady]);
  // Burst symbols stay hidden through the result's exit and the feature,
  // and the paid grid shows again once Base is on show.
  const freeSpinsKeepConcealed = state.freeSpins !== null;
  const cappedScatter =
    state.outcome?.freeSpinsActivated &&
    state.outcome.freeSpinCount === 0 &&
    !state.outcome.bonusActivated;
  const concealResult =
    liveResult &&
    !reduced &&
    (presentingPop ||
      (!cappedScatter &&
        (current.id !== "base" ||
          freeSpinsKeepConcealed ||
          state.bonus !== null)));
  useEffect(() => {
    if (state.spin && !reduced)
      prepareSymbolBursts(
        url,
        state.spin.result
          .flat()
          .filter((symbol) => symbol === "scatter" || symbol === "bonus")
      );
  }, [state.spin, reduced, url]);
  useEffect(
    () => () => {
      if (delay.current?.event === symbolBurst)
        clearTimeout(delay.current.timer);
    },
    [symbolBurst, liveResult, reduced]
  );
  const onStart = useCallback(
    (cells: readonly SymbolBurstCell[]) => {
      setPop((previous) =>
        previous.event === symbolBurst && previous.phase === "burst"
          ? { ...previous, concealed: cells }
          : previous
      );
    },
    [symbolBurst]
  );
  const onComplete = useCallback(() => {
    setPop((previous) =>
      previous.event === symbolBurst
        ? { ...previous, phase: "complete" }
        : previous
    );
  }, [symbolBurst]);
  useEffect(() => {
    if (liveResult && pop.phase === "complete")
      actions.symbolBurstsCompleted(symbolBurst.spinId);
  }, [actions, liveResult, pop.phase, symbolBurst.spinId]);
  const bonusOpen = state.bonus !== null && state.bonus.phase !== "activation";
  return (
    <>
      <ReelGrid
        reels={presentation.reels}
        highlights={
          state.spin
            ? []
            : showPaylineWin
              ? symbolBurst.cells
              : current.highlights
        }
        threeReelCells={
          showPaylineWin ? threeReelWins.flatMap((win) => win.cells) : []
        }
        longPaylineWins={showPaylineWin ? longPaylineWins : []}
        concealedCells={concealResult ? pop.concealed : []}
        dimmed={
          !state.spin &&
          current.overlay !== "none" &&
          !(showPaylineWin && (presentingReelEffects || phase === "exit"))
        }
      />
      {showPaylineWin || presentingPop ? (
        <div
          key={symbolBurst.spinId}
          className="pointer-events-none absolute inset-0 z-[16]"
          data-burst-line={symbolBurst.spinId}
          data-pop-phase={pop.phase}
          onAnimationEnd={(event) => {
            // A four- and a five-reel line can share a result: both stay
            // until the longer one's payout has faded.
            if (
              event.animationName === "sprint-long-payline-payout" &&
              (event.target as HTMLElement).parentElement?.dataset
                .longPaylineLength === String(longestPayline)
            )
              setCompletedLongWin(symbolBurst);
          }}
          onAnimationStart={(event) => {
            const outlined =
              event.animationName === "sprint-layer-reveal" &&
              (event.target as HTMLElement).dataset.stateLayer ===
                "cell-outlines";
            if (!outlined) return;
            // The outlines' first animation starts the one delay a spin gets.
            if (
              !presentingPop ||
              pop.phase !== "line" ||
              delay.current?.event === symbolBurst
            )
              return;
            delay.current = {
              event: symbolBurst,
              timer: setTimeout(() => {
                setPop((previous) =>
                  previous.event === symbolBurst && previous.phase === "delay"
                    ? { ...previous, phase: "burst" }
                    : previous
                );
              }, symbolBurstDelayMs),
            };
            setPop((previous) =>
              previous.event === symbolBurst && previous.phase === "line"
                ? { ...previous, phase: "delay" }
                : previous
            );
          }}
        >
          {presentingPop ? (
            <WinningEffects wins={[]} triggerCells={burstEvent.cells} />
          ) : null}
          {showPaylineWin
            ? paylineWins.map((win) => (
                <PaylineWinEffects key={win.lineId} win={win} />
              ))
            : null}
        </div>
      ) : null}
      {presentingPop && pop.phase === "burst" ? (
        <SymbolBursts
          event={burstEvent}
          onStart={onStart}
          onComplete={onComplete}
        />
      ) : null}
      <BigWinCoins
        active={
          !presentingReelEffects &&
          current.overlay === "big-win" &&
          phase === "enter" &&
          !state.spin &&
          !state.bonus
        }
        eventId={state.outcome ?? revision}
        onVideoVisibility={setCoinVideoVisible}
      />
      <div
        key={`${current.id}-${revision}`}
        data-state-transition={current.id}
        data-phase={phase}
        data-coin-video={coinVideoVisible || undefined}
        className="sprint-state-transition pointer-events-none absolute inset-0 z-[16]"
      >
        {presentingReelEffects || state.spin || bonusOpen ? null : (
          <GameStateRenderer presentation={current} />
        )}
      </div>
    </>
  );
}
