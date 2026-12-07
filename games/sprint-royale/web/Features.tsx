"use client";
// The Free Spins status strip above the reels, and the Sprint Finish board
// over them (slots-demo's feature components). The server keeps the board:
// a pick reveals its reward only once the server has answered.
import { useEffect, useRef } from "react";
import { BONUS, RULES } from "../rules/config";
import { formatChips } from "./format";
import { layout } from "./layout";
import { Art, useGameSession } from "./session";
import { symbolSlot, ui } from "./sprites";

const first = layout.slots[0]!;
const last = layout.slots[4]!;
const reelsWidth = last.x + last.width - first.x;

/** Feature information only: the cabinet, console and reels keep their places. */
export function FreeSpinsStatus() {
  const { state, t } = useGameSession();
  const feature = state.freeSpins;
  if (!feature) return null;
  const title =
    feature.phase === "completed"
      ? t("sprint-royale.free.completed")
      : feature.phase === "retrigger"
        ? t("sprint-royale.free.retrigger", {
            count: RULES.freeSpinRetriggerCount,
          })
        : feature.phase === "trigger"
          ? t("sprint-royale.free.trigger", { count: RULES.freeSpinCount })
          : t("sprint-royale.free.title");
  return (
    <aside
      aria-label={t("sprint-royale.free.region")}
      role="status"
      aria-live="polite"
      data-feature-phase={feature.phase}
      className="text-(color:--game-white) border-(color:--game-gold) bg-(color:--game-navy)/95 absolute z-[35] rounded-lg border px-4 py-2 shadow-lg"
      style={{ left: first.x, top: first.y - 68, width: reelsWidth }}
    >
      <div className="text-(color:--game-gold) flex items-center justify-between gap-4 text-[17px] font-bold">
        <h2>{title}</h2>
        <p>
          {t("sprint-royale.free.remaining")}{" "}
          <span data-free-spins-remaining>{feature.remaining}</span>
        </p>
        <p>
          {t("sprint-royale.free.total")}{" "}
          <span data-free-spins-total className="tabular-nums">
            {formatChips(feature.totalWin)}
          </span>
        </p>
      </div>
      <div className="text-(color:--game-white)/85 mt-1 flex items-center justify-between gap-4 text-[13px]">
        <p>
          {feature.phase === "completed"
            ? t("sprint-royale.free.summary", { played: feature.played })
            : t("sprint-royale.free.locked", { bet: formatChips(feature.bet) })}
        </p>
      </div>
    </aside>
  );
}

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
  return (
    <section
      role="region"
      aria-labelledby="sprint-finish-title"
      data-bonus-phase={bonus.phase}
      className="text-(color:--game-white) border-(color:--game-gold) bg-(color:--game-navy)/98 absolute z-[19] flex flex-col items-center justify-center gap-2 rounded-xl border-2 p-4 text-center shadow-xl"
      style={{
        left: first.x,
        top: first.y,
        width: reelsWidth,
        height: first.height,
      }}
    >
      <h2
        id="sprint-finish-title"
        className="text-(color:--game-gold) text-[28px] leading-tight font-black italic"
      >
        {t("sprint-royale.bonus.title")}
      </h2>
      <p className="text-[16px] font-bold tracking-wider">
        {t("sprint-royale.bonus.choose", { count: BONUS.selections })}
      </p>
      <p className="text-(color:--game-white)/80 text-[13px]">
        {t("sprint-royale.bonus.locked", { bet: formatChips(bonus.bet) })}
      </p>
      <div
        className="flex w-full justify-center gap-3"
        aria-label={t("sprint-royale.bonus.flags")}
      >
        {BONUS.rewards.map((_, index) => {
          const selected = bonus.selections.find(
            (selection) => selection.index === index
          );
          return (
            <button
              key={index}
              type="button"
              ref={(button) => {
                flags.current[index] = button;
              }}
              aria-label={
                selected
                  ? t("sprint-royale.bonus.flagPicked", {
                      n: index + 1,
                      multiplier: selected.multiplier,
                      amount: formatChips(selected.amount),
                    })
                  : t("sprint-royale.bonus.flagCovered", { n: index + 1 })
              }
              data-character-activity
              disabled={!!selected || bonus.phase !== "selecting"}
              onClick={() => actions.pickBonus(bonus.id, index)}
              className="focus-visible:outline-(color:--game-white) relative flex h-[112px] w-[112px] shrink-0 flex-col items-center justify-center rounded-full border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-2 enabled:cursor-pointer enabled:hover:brightness-125 enabled:active:brightness-90"
            >
              <Art
                slot={ui.buttons.bonusFlagSkin.slot}
                width={144}
                height={144}
                className="pointer-events-none absolute inset-0 h-full w-full"
              />
              {selected ? (
                <span className="relative flex flex-col gap-1 leading-tight font-bold">
                  <span className="text-(color:--game-gold) text-[20px]">
                    {t("sprint-royale.bonus.multiplier", {
                      multiplier: selected.multiplier,
                    })}
                  </span>
                  <span className="text-[14px] tabular-nums">
                    {formatChips(selected.amount)}
                  </span>
                </span>
              ) : (
                <span className="relative flex flex-col items-center">
                  <Art slot={symbolSlot("bonus")} width={64} height={64} />
                  <span className="text-[12px] font-bold">
                    {t("sprint-royale.bonus.flag", { n: index + 1 })}
                  </span>
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div role="status" aria-live="polite" className="flex flex-col gap-1">
        <p className="text-[16px]">
          {t("sprint-royale.bonus.remaining")}{" "}
          <span data-bonus-remaining>
            {BONUS.selections - bonus.selections.length}
          </span>
        </p>
        <p className="text-(color:--game-gold) text-[24px] font-bold">
          {t("sprint-royale.bonus.total")}{" "}
          <span data-bonus-total className="tabular-nums">
            {formatChips(bonus.totalWin)}
          </span>
        </p>
        {bonus.phase === "completed" ? (
          <>
            <h3 className="text-[18px] font-bold">
              {t("sprint-royale.bonus.completed")}
            </h3>
            <p data-bonus-summary className="text-[15px]">
              {bonus.selections
                .map((selection) =>
                  t("sprint-royale.bonus.pick", {
                    multiplier: selection.multiplier,
                    amount: formatChips(selection.amount),
                  })
                )
                .join(" + ")}{" "}
              · {t("sprint-royale.bonus.paid")}
            </p>
          </>
        ) : null}
      </div>
      {bonus.phase === "completed" ? (
        <button
          ref={continueButton}
          type="button"
          data-character-activity
          onClick={() => actions.continueBonus(bonus.id)}
          className="text-(color:--game-white) border-(color:--game-gold) focus-visible:outline-(color:--game-white) cursor-pointer rounded-lg border-2 px-8 py-2 text-[17px] font-bold hover:brightness-125 focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          {t("sprint-royale.bonus.continue")}
        </button>
      ) : null}
    </section>
  );
}
