"use client";
// The Free Spins bar above the reels, and the Sprint Finish board over them
// (slots-demo's feature components). The server keeps the board: a pick is
// marked once the server has answered, and the picked flags' rewards show
// when the last one is picked.
import { useEffect, useRef } from "react";
import { BONUS } from "../rules/config";
import { fitAmountText, formatChips } from "./format";
import { box, layout } from "./layout";
import { Art, useGameSession } from "./session";
import { informationArt, symbolSlot } from "./sprites";
import "./features.css";

const firstReel = layout.slots[0]!;
const lastReel = layout.slots[4]!;
const barWidth = lastReel.x + lastReel.width - firstReel.x - 12;

/** Feature information only: the cabinet, console and reels keep their places. */
export function FreeSpinsStatus() {
  const { state, t } = useGameSession();
  const feature = state.freeSpins;
  if (!feature) return null;
  const completed = feature.phase === "completed";
  const awarded = state.outcome?.freeSpinCount;
  const announcement = completed
    ? t("sprint-royale.free.completed")
    : awarded && feature.phase === "retrigger"
      ? t("sprint-royale.free.retrigger", { count: awarded })
      : awarded && feature.phase === "trigger"
        ? t("sprint-royale.free.trigger", { count: awarded })
        : null;
  // The right column is a third of the bar, less its padding, label and gap.
  const total = fitAmountText(feature.totalWin, {
    width: barWidth * 0.33 - 136,
    maxSize: 25,
  });
  return (
    <aside
      aria-label={t("sprint-royale.free.region")}
      role="status"
      aria-live="polite"
      data-feature-phase={feature.phase}
      className="sprint-free-spins-status"
      style={{
        left: firstReel.x + 6,
        top: firstReel.y - 53,
        width: barWidth,
      }}
    >
      <div className="sprint-free-spins-bar" data-free-spins-bar>
        <div className="sprint-free-spins-banner">
          <h2>{t("sprint-royale.free.title")}</h2>
          <span className="sprint-free-spins-chevrons" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          {completed ? (
            <span className="sprint-free-spins-complete" aria-hidden="true">
              {t("sprint-royale.free.complete")}
            </span>
          ) : null}
        </div>
        <p className="sprint-free-spins-metric">
          <span>{t("sprint-royale.free.remaining")}</span>
          <strong data-free-spins-remaining>{feature.remaining}</strong>
        </p>
        <p className="sprint-free-spins-metric">
          <span>{t("sprint-royale.free.total")}</span>
          <strong data-free-spins-total style={{ fontSize: total.size }}>
            {total.text}
          </strong>
        </p>
      </div>
      {announcement ? <p className="sr-only">{announcement}</p> : null}
      <p className="sr-only">
        {completed
          ? t("sprint-royale.free.summary", { played: feature.played })
          : t("sprint-royale.free.locked", { bet: formatChips(feature.bet) })}
      </p>
    </aside>
  );
}

const frames = ["default", "hover", "pressed"] as const;

/** The board: an interactive sibling of the state artwork, which never takes pointers. */
export function BonusFeature() {
  const { state, actions, t } = useGameSession();
  const bonus = state.bonus;
  const flags = useRef<(HTMLButtonElement | null)[]>([]);
  const continueButton = useRef<HTMLButtonElement>(null);
  const entryId = bonus?.id;
  const phase = bonus?.phase;
  const selectedCount = bonus?.selections.length;
  useEffect(() => {
    if (!phase || phase === "activation") return;
    if (phase === "completed") continueButton.current?.focus();
    else flags.current.find((button) => button && !button.disabled)?.focus();
    // Sound, Turbo and other updates must not move keyboard focus.
  }, [entryId, phase, selectedCount]);
  if (!bonus || bonus.phase === "activation") return null;

  const completed = bonus.phase === "completed";
  const remaining = BONUS.selections - bonus.selections.length;
  const total = fitAmountText(bonus.totalWin, { width: 420, maxSize: 43 });
  return (
    <section
      role="region"
      aria-labelledby="sprint-finish-title"
      data-bonus-phase={bonus.phase}
      className="sprint-finish"
      style={box(layout.window, 19)}
    >
      <header className="sprint-finish-header">
        <h2 id="sprint-finish-title">{t("sprint-royale.bonus.title")}</h2>
      </header>
      <div className="sprint-finish-progress">
        <p className="sprint-finish-instruction">
          {completed
            ? t("sprint-royale.bonus.rewards")
            : t("sprint-royale.bonus.choose", { count: BONUS.selections })}
        </p>
        <div className="sprint-finish-counter" role="status">
          <div className="sprint-finish-indicators" aria-hidden="true">
            {Array.from({ length: BONUS.selections }, (_, index) => (
              <span key={index} data-pick-available={index < remaining} />
            ))}
          </div>
          <p>
            <span data-bonus-remaining>{remaining}</span>{" "}
            {t(
              remaining === 1
                ? "sprint-royale.bonus.pickLeft"
                : "sprint-royale.bonus.picksLeft"
            )}
          </p>
        </div>
      </div>
      <div
        className="sprint-finish-cards"
        role="group"
        aria-label={t("sprint-royale.bonus.flags")}
      >
        {BONUS.rewards.map((_, index) => {
          const selected = bonus.selections.find(
            (selection) => selection.index === index
          );
          const reward = completed ? selected : undefined;
          const amount = reward
            ? fitAmountText(reward.amount, { width: 162, maxSize: 28 })
            : undefined;
          return (
            <button
              type="button"
              key={index}
              ref={(button) => {
                flags.current[index] = button;
              }}
              aria-label={
                reward && amount
                  ? t("sprint-royale.bonus.flagPicked", {
                      n: index + 1,
                      multiplier: reward.multiplier,
                      amount: amount.text,
                    })
                  : t(
                      selected
                        ? "sprint-royale.bonus.flagSelected"
                        : "sprint-royale.bonus.flagCovered",
                      { n: index + 1 }
                    )
              }
              data-character-activity
              data-bonus-card={index}
              data-bonus-selected={!!selected}
              data-bonus-revealed={!!reward}
              disabled={!!selected || completed}
              onClick={() => actions.pickBonus(bonus.id, index)}
              className="sprint-finish-card"
            >
              <span className="sprint-finish-card-body">
                {reward && amount ? (
                  <>
                    <strong className="sprint-finish-multiplier">
                      {t("sprint-royale.bonus.multiplier", {
                        multiplier: reward.multiplier,
                      })}
                    </strong>
                    <span className="sprint-finish-line-bet">
                      {t("sprint-royale.bonus.lineBet")}
                    </span>
                    <span
                      data-bonus-reward
                      className="sprint-finish-reward"
                      style={{ fontSize: `${amount.size / 10}cqw` }}
                    >
                      {amount.text}
                    </span>
                  </>
                ) : (
                  <Art
                    slot={symbolSlot("bonus")}
                    width={512}
                    height={512}
                    draggable={false}
                  />
                )}
              </span>
              <span className="sprint-finish-label">
                {t("sprint-royale.bonus.flag", { n: index + 1 })}
              </span>
            </button>
          );
        })}
      </div>
      <p className="sprint-finish-info">{t("sprint-royale.bonus.info")}</p>
      <footer className="sprint-finish-footer">
        <div className="sprint-finish-total" role="status">
          <p>{t("sprint-royale.bonus.total")}</p>
          <strong
            data-bonus-total
            style={{ fontSize: `${total.size / 10}cqw` }}
          >
            {total.text}
          </strong>
        </div>
        {completed ? (
          <div className="sprint-finish-completion">
            <button
              type="button"
              ref={continueButton}
              data-character-activity
              className="sprint-finish-continue"
              onClick={() => actions.continueBonus(bonus.id)}
            >
              {frames.map((frame) => (
                <Art
                  key={frame}
                  slot={informationArt.primary[frame].slot}
                  width={informationArt.primary[frame].width}
                  height={informationArt.primary[frame].height}
                  draggable={false}
                  data-button-frame={frame}
                />
              ))}
              <span>{t("sprint-royale.bonus.continue")}</span>
            </button>
          </div>
        ) : null}
      </footer>
    </section>
  );
}
