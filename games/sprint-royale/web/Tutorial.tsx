"use client";
// The tutorial (slots-demo's tutorial coach): eight lessons on a practice
// table, with the controls they teach outlined on the stage, the paylines
// traced, and each lesson's next action. Practice chips only.
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { BONUS, PAYLINES, PAYTABLE, RULES } from "../rules/config";
import { formatChips } from "./format";
import {
  box,
  cellRect,
  consoleSpacing,
  layout,
  stage,
  symbolRect,
  type Rect,
} from "./layout";
import { regularWinMatchCounts, tutorialBet, tutorialSteps } from "./scripts";
import { useGameSession, type Session } from "./session";
import "./tutorial.css";

/** The header button that opens the tutorial; focus returns to it on exit. */
export const tutorialLauncherId = "sprint-royale-tutorial";

type TraceShape = "rounded" | "spin" | "line" | "bonus";

function HighlightTrace({ shape }: { shape: TraceShape }) {
  const radius = shape === "spin" ? "50%" : shape === "bonus" ? 6.5 : 7.5;
  return (
    <svg
      className="tutorial-trace"
      data-tutorial-trace={shape}
      aria-hidden="true"
    >
      {shape === "line" ? (
        <line x1="0" y1="50%" x2="100%" y2="50%" pathLength="100" />
      ) : (
        <rect rx={radius} ry={radius} pathLength="100" />
      )}
    </svg>
  );
}

type BonusTarget = { id: number | "continue"; rect: Rect };

/** Traces the Sprint Finish flags or Continue, outside the board's clipping. */
function BonusTraces({
  results,
  selected,
}: {
  results: boolean;
  selected: readonly number[];
}) {
  const root = useRef<HTMLDivElement>(null);
  const [targets, setTargets] = useState<BonusTarget[]>([]);
  useLayoutEffect(() => {
    const layer = root.current;
    const board = layer?.parentElement?.querySelector(".sprint-finish");
    if (!layer || !board) return;
    const controls = [
      ...board.querySelectorAll(
        results ? ".sprint-finish-continue" : "[data-bonus-card]"
      ),
    ];
    const observer = new ResizeObserver(() => {
      const bounds = layer.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const scaleX = layer.offsetWidth / bounds.width;
      const scaleY = layer.offsetHeight / bounds.height;
      setTargets(
        controls.map((control) => {
          const rect = control.getBoundingClientRect();
          const card = control.getAttribute("data-bonus-card");
          return {
            id: card === null ? "continue" : Number(card),
            rect: {
              x: (rect.left - bounds.left) * scaleX,
              y: (rect.top - bounds.top) * scaleY,
              width: rect.width * scaleX,
              height: rect.height * scaleY,
            },
          };
        })
      );
    });
    observer.observe(layer);
    controls.forEach((control) => observer.observe(control));
    return () => observer.disconnect();
  }, [results]);
  return (
    <div
      ref={root}
      className="pointer-events-none absolute inset-0 z-[39]"
      aria-hidden="true"
    >
      {targets
        .filter(({ id }) => id === "continue" || !selected.includes(id))
        .map(({ id, rect }) => (
          <span key={id} data-tutorial-bonus-trace={id} style={box(rect)}>
            <HighlightTrace shape="bonus" />
          </span>
        ))}
    </div>
  );
}

type Target = [name: string, rect: Rect];
const coachX = layout.cabinet.x + layout.cabinet.width + 10;
const coachWidth = stage.width - coachX - 20;
const betField: Rect = {
  x: layout.totalBet.x + consoleSpacing.betTextInset,
  y: layout.totalBet.y + consoleSpacing.panelPad,
  width: layout.totalBet.width - 2 * consoleSpacing.betTextInset,
  height: layout.totalBet.height - 2 * consoleSpacing.panelPad,
};
const highlightAreas: Target[] = [
  ["reels", layout.window],
  ["balance", layout.balance],
  ["bet-overview", layout.totalBet],
  ["bet", betField],
  ["spin", layout.spin],
  ["turbo", layout.turbo],
  ["autoplay", layout.autoplay],
  ["win", layout.win],
  ...layout.slots.flatMap((_, reel) =>
    [0, 1, 2].map(
      (row): Target => [`cell-${reel}-${row}`, symbolRect(reel, row)]
    )
  ),
];
const key = (name: string) => `sprint-royale.tutorial.${name}`;

function instructions({ tutorial, state, t }: Session): string {
  const { canNext, started, lesson } = tutorial;
  switch (lesson) {
    case "interface":
    case "paylines":
    case "win":
    case "bonus":
      return t(key(`${lesson}.text`));
    case "bet":
      return t(key("bet.text"), {
        bet: formatChips(tutorialBet),
        lineBet: formatChips(tutorialBet / PAYLINES.length),
      });
    case "spin":
      return t(key(canNext ? "spin.done" : "spin.text"));
    case "wild":
      return canNext
        ? t(key("wild.done"), { win: formatChips(state.win) })
        : t(key("wild.text"));
    case "free-spins":
      return canNext
        ? t(key("free-spins.done"))
        : started
          ? t(key("free-spins.playing"))
          : t(key("free-spins.text"), {
              count: RULES.freeSpinCount,
              retrigger: RULES.freeSpinRetriggerCount,
              cap: RULES.maxFreeSpinsPerFeature,
            });
  }
}

function cue({ tutorial, state, t }: Session): string {
  const { lesson } = tutorial;
  if (lesson === "interface") return t(key("cue.interface"));
  if (lesson === "paylines") return t(key("cue.paylines"));
  if (lesson === "bet")
    return t(key(tutorial.canNext ? "cue.betSet" : "cue.bet"));
  if (lesson === "win" && !state.spin)
    return t(
      key(
        tutorial.canNext
          ? "cue.winAgain"
          : tutorial.started
            ? "cue.wait"
            : "cue.winChoose"
      )
    );
  if (tutorial.canSpin) return t(key(`cue.spin.${lesson}`));
  if (tutorial.freeSpinsSkip === "pending") return t(key("cue.skipPending"));
  if (tutorial.freeSpinsSkip === "available") return t(key("cue.skip"));
  if (state.spin) return t(key("cue.reels"));
  if (state.bonus?.phase === "selecting") {
    const remaining = BONUS.selections - state.bonus.selections.length;
    return t(key(remaining === 1 ? "cue.pickOne" : "cue.pick"), {
      count: remaining,
    });
  }
  if (state.bonus?.phase === "completed") return t(key("cue.bonusDone"));
  if (state.freeSpins?.phase === "completed") return t(key("cue.freeDone"));
  if (state.freeSpins) return t(key("cue.freeNext"));
  if (tutorial.started && !tutorial.canNext) return t(key("cue.wait"));
  if (tutorial.lastLesson) return t(key("cue.finish"));
  if (lesson === "wild") return t(key("cue.wild"));
  if (lesson === "free-spins") return t(key("cue.free"));
  return t(key("cue.win"));
}

function targetsOf({ tutorial, state }: Session): string[] {
  const cells = (list: readonly { reel: number; row: number }[]) =>
    list.map(({ reel, row }) => `cell-${reel}-${row}`);
  switch (tutorial.lesson) {
    case "interface":
      return ["reels", "balance", "bet-overview", "spin", "turbo", "autoplay"];
    case "paylines":
      return ["reels"];
    case "bet":
      return ["bet"];
    case "win": {
      const shown = tutorial.started ? state.outcome?.highlights : undefined;
      return shown?.length ? cells(shown) : ["reels"];
    }
  }
  if (tutorial.canSpin) return ["spin"];
  if (state.bonus?.phase === "selecting" || state.bonus?.phase === "completed")
    return [];
  if (!tutorial.canNext) return ["reels"];
  if (tutorial.lesson === "spin" || tutorial.lesson === "wild")
    return [
      "win",
      ...cells(
        (state.outcome?.highlights ?? []).filter(
          (cell) =>
            tutorial.lesson !== "wild" ||
            state.reels[cell.reel]?.[cell.row] === "wild"
        )
      ),
    ];
  return [];
}

export function TutorialCoach() {
  const session = useGameSession();
  const { tutorial, state, t } = session;
  const heading = useRef<HTMLHeadingElement>(null);
  const wasActive = useRef(false);
  useEffect(() => {
    if (tutorial.active) {
      heading.current?.focus({ preventScroll: true });
      wasActive.current = true;
    } else if (wasActive.current && tutorial.canEnter) {
      document
        .getElementById(tutorialLauncherId)
        ?.focus({ preventScroll: true });
      wasActive.current = false;
    }
  }, [tutorial.active, tutorial.index, tutorial.canEnter]);

  if (!tutorial.active) return null;

  const action = cue(session);
  const targets = new Set(targetsOf(session));
  const showPaylines = tutorial.lesson === "paylines";
  const showWinExamples = tutorial.lesson === "win";
  const matchCount = tutorial.winMatchCount;
  const award = matchCount ? state.outcome?.wins[0] : undefined;
  const bonus = state.bonus;
  const steps = tutorialSteps.length;
  return (
    <>
      {highlightAreas.map(([name, rect]) => {
        const active = targets.has(name);
        return (
          <span
            key={name}
            className={
              name === "spin"
                ? "tutorial-highlight tutorial-highlight-spin"
                : "tutorial-highlight"
            }
            data-tutorial-highlight={active ? name : undefined}
            style={box(rect, 39)}
            aria-hidden="true"
          >
            {active ? (
              <HighlightTrace shape={name === "spin" ? "spin" : "rounded"} />
            ) : null}
          </span>
        );
      })}
      {PAYLINES.map(({ id, rows }) => {
        const first = cellRect(0, rows[0]);
        const last = cellRect(4, rows[4]);
        return (
          <span
            key={id}
            className="tutorial-payline"
            data-tutorial-payline={showPaylines ? id : undefined}
            aria-hidden="true"
            style={box(
              {
                x: first.x + 12,
                y: first.y + first.height / 2,
                width: last.x + last.width - first.x - 24,
                height: 0,
              },
              39
            )}
          >
            {showPaylines ? <HighlightTrace shape="line" /> : null}
            <span>{t(`sprint-royale.rules.line.${id}`)}</span>
          </span>
        );
      })}
      {showWinExamples ? (
        <ol
          className="tutorial-reel-direction"
          aria-label={t(key("win.order"))}
          style={box(
            {
              x: layout.window.x,
              y: layout.window.y + 5,
              width: layout.window.width,
              height: 21,
            },
            39
          )}
        >
          {layout.slots.map((_, index) => (
            <li key={index}>{t(key("win.reel"), { reel: index + 1 })}</li>
          ))}
        </ol>
      ) : null}
      {tutorial.lesson === "bonus" &&
      (bonus?.phase === "selecting" || bonus?.phase === "completed") ? (
        <BonusTraces
          key={bonus.phase}
          results={bonus.phase === "completed"}
          selected={bonus.selections.map(({ index }) => index)}
        />
      ) : null}
      <section
        className="tutorial-coach"
        role="region"
        aria-labelledby="sprint-royale-tutorial-title"
        data-tutorial-step={tutorial.lesson}
        style={
          {
            "--tutorial-coach-x": `${coachX}px`,
            "--tutorial-coach-width": `${coachWidth}px`,
          } as CSSProperties
        }
      >
        <header>
          <h2 id="sprint-royale-tutorial-title">{t(key("title"))}</h2>
          <p className="tutorial-intro">{t(key("intro"))}</p>
        </header>
        <div className="tutorial-progress">
          <p className="tutorial-step">
            {t(key("step"), { step: tutorial.index + 1, steps })}
          </p>
          <div
            className="tutorial-progress-bar"
            role="progressbar"
            aria-label={t(key("progress"))}
            aria-valuemin={0}
            aria-valuemax={steps}
            aria-valuenow={tutorial.index + 1}
            aria-valuetext={t(key("step"), {
              step: tutorial.index + 1,
              steps,
            })}
          >
            {tutorialSteps.map((id, index) => (
              <span
                key={id}
                aria-hidden="true"
                data-progress={
                  index < tutorial.index
                    ? "complete"
                    : index === tutorial.index
                      ? "current"
                      : "upcoming"
                }
              />
            ))}
          </div>
        </div>
        <div className="tutorial-lesson" key={tutorial.lesson}>
          <h3 ref={heading} tabIndex={-1}>
            {t(key(`${tutorial.lesson}.title`))}
          </h3>
          <p className="tutorial-instructions">{instructions(session)}</p>
          {showWinExamples ? (
            <div className="tutorial-win-examples">
              <p>{t(key("win.mismatch"))}</p>
              <div role="group" aria-label={t(key("win.examples"))}>
                {regularWinMatchCounts.map((count) => (
                  <button
                    key={count}
                    type="button"
                    aria-label={t(key("win.match"), { count })}
                    aria-pressed={matchCount === count}
                    disabled={!tutorial.canSelectWinExample}
                    onClick={() => tutorial.selectWinExample(count)}
                  >
                    <span>{t(key("win.match"), { count })}</span>
                    <small>{t(key("win.reels"), { count })}</small>
                  </button>
                ))}
              </div>
              {matchCount ? (
                <p aria-live="polite" data-tutorial-win-example={matchCount}>
                  {t(key(`win.example${matchCount}`))}
                  {award
                    ? ` ${t(key("win.pays"), {
                        multiplier: PAYTABLE.trophy[matchCount],
                        amount: formatChips(award.amount),
                      })}`
                    : null}
                </p>
              ) : null}
            </div>
          ) : null}
          {action ? (
            <div className="tutorial-cue">
              <p className="tutorial-cue-heading">
                <span className="tutorial-cue-icon" aria-hidden="true" />
                {t(key("cue.heading"))}
              </p>
              <p role="status">{action}</p>
            </div>
          ) : null}
          {tutorial.freeSpinsSkip ? (
            <button
              type="button"
              className="tutorial-skip"
              disabled={tutorial.freeSpinsSkip === "pending"}
              onClick={tutorial.skipFreeSpins}
            >
              {t(key("skip"))}
            </button>
          ) : null}
        </div>
        <div className="tutorial-actions">
          {tutorial.canBack ? (
            <button type="button" onClick={tutorial.back}>
              {t(key("back"))}
            </button>
          ) : null}
          <button
            type="button"
            className="tutorial-next"
            disabled={!tutorial.canNext}
            onClick={tutorial.next}
          >
            {t(key(tutorial.lastLesson ? "finish" : "next"))}
          </button>
          <button
            type="button"
            className="tutorial-exit"
            onClick={tutorial.exit}
          >
            {t(key("exit"))}
          </button>
        </div>
        <p className="tutorial-credits">{t(key("credits"))}</p>
      </section>
    </>
  );
}
