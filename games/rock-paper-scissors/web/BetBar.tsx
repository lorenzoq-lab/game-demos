"use client";
// The design's bet bar, in dark stone: the amount in its well between the
// minus and plus domes, the embossed chips that set it, and Place Bet, the
// designer's glowing onyx in its rune-carved frame. At the AI's tables Place
// Bet plays a match for the amount; at the quick-match table the chips are
// the queues' stakes, and Place Bet joins the queue (Stop looking leaves it).
import type { RockPaperScissorsView } from "../rules/view";
import type { Tier } from "../rules/tables";
import { amount, lettering, paleGold, type ArtUrl } from "./art";
import { chip, CHIP_LOOKS, Dome, PlaceBetFace, StoneBar, well } from "./look";
import type { Send } from "./Challenges";
import type { T } from "./shapes";
import { offeredLimits, type OfferedLimits } from "./stakes";

/**
 * The AI's tables' chips: five handy wagers spread evenly from the least to
 * the most, in the table's steps (fewer where the range is short).
 */
export function aiChips(limits: OfferedLimits): number[] {
  const { wagerMin: min, wagerMax: max, wagerStep: step } = limits;
  const picks = [0, 1, 2, 3, 4].map(
    (i) => min + Math.round(((max - min) * i) / 4 / step) * step
  );
  return [...new Set(picks.filter((n) => n >= min && n <= max))];
}

function DomeButton({
  glyph,
  label,
  disabled,
  onClick,
  testId,
}: {
  glyph: "minus" | "plus";
  label: string;
  disabled: boolean;
  onClick: () => void;
  testId: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="relative z-10 size-12 shrink-0 rounded-full transition-[scale,filter] enabled:hover:brightness-125 enabled:active:scale-95 disabled:cursor-not-allowed disabled:brightness-[0.6] sm:size-14"
      data-testid={testId}
    >
      <Dome glyph={glyph} />
    </button>
  );
}

export function BetBar({
  view,
  value,
  onValue,
  busy,
  send,
  art,
  tier,
  balance,
  t,
}: {
  view: RockPaperScissorsView;
  /** The amount picked: the AI's wager, or the queue's stake. */
  value: number;
  onValue: (n: number) => void;
  busy: boolean;
  send: Send;
  art: ArtUrl;
  /** The table's tier, whose onyx the Place Bet is. */
  tier: Tier;
  /** The player's chips, which bound a table with no limit. */
  balance: number | null;
  t: T;
}) {
  const limits = offeredLimits(view.limits, balance);
  const ai = view.kind === "ai";
  const me = view.seats[view.yourSeat];
  const queued = view.queue.find((q) => q.you);
  const playing =
    me?.status === "playing" || view.yourGame?.phase === "in_round";
  const chips = ai ? aiChips(limits) : view.queue.map((q) => q.stake);
  const { wagerMin, wagerMax, wagerStep } = limits;
  const index = chips.indexOf(value);
  const step = (dir: 1 | -1) => {
    if (ai)
      onValue(Math.min(wagerMax, Math.max(wagerMin, value + dir * wagerStep)));
    else onValue(chips[Math.min(chips.length - 1, Math.max(0, index + dir))]!);
  };
  const locked = busy || playing || queued !== undefined;
  const waiting = view.queue.find((q) => q.stake === value)?.waiting ?? 0;

  let place: string;
  let onPlace: () => void;
  let testId: string;
  if (ai) {
    place = t("rock-paper-scissors.bet.place");
    onPlace = () => void send({ type: "play", amount: value });
    testId = "rock-paper-scissors.play";
  } else if (queued) {
    place = t("rock-paper-scissors.queue.leave");
    onPlace = () => void send({ type: "unqueue" });
    testId = "rock-paper-scissors.unqueue";
  } else {
    place = t("rock-paper-scissors.bet.place");
    onPlace = () => void send({ type: "queue", amount: value });
    testId = `rock-paper-scissors.queue.${value}`;
  }

  return (
    <div
      className="flex flex-col items-stretch gap-3 lg:flex-row lg:items-center"
      data-testid="rock-paper-scissors.bet"
    >
      <StoneBar className="flex min-h-24 flex-1 flex-wrap items-center justify-center gap-x-4 gap-y-2 px-8 py-3 sm:px-10 xl:justify-between">
        <span className={`${lettering} hidden text-base sm:inline xl:text-lg`}>
          {t(
            ai
              ? "rock-paper-scissors.bet.amount"
              : "rock-paper-scissors.bet.stake"
          )}
        </span>
        <div className="flex items-center">
          <DomeButton
            glyph="minus"
            label={t("rock-paper-scissors.bet.less")}
            disabled={locked || (ai ? value <= wagerMin : index <= 0)}
            onClick={() => step(-1)}
            testId="rock-paper-scissors.bet.less"
          />
          <output
            className="-mx-4 flex h-11 min-w-40 items-center justify-center rounded-md px-8 font-display text-xl font-bold whitespace-nowrap text-(color:--game-gold-light) [text-shadow:0_1px_2px_var(--game-ink)] sm:h-12 sm:min-w-48 sm:text-2xl"
            style={well()}
            data-testid="rock-paper-scissors.wager"
          >
            {queued
              ? t("rock-paper-scissors.queue.waiting", {
                  stake: amount(queued.stake),
                })
              : t("rock-paper-scissors.bet.chips", { amount: amount(value) })}
          </output>
          <DomeButton
            glyph="plus"
            label={t("rock-paper-scissors.bet.more")}
            disabled={
              locked || (ai ? value >= wagerMax : index >= chips.length - 1)
            }
            onClick={() => step(1)}
            testId="rock-paper-scissors.bet.more"
          />
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {chips.map((n, i) => (
            <button
              key={n}
              type="button"
              aria-pressed={value === n}
              disabled={locked}
              onClick={() => onValue(n)}
              className={`flex size-12 items-center justify-center rounded-full font-display text-[0.62rem] font-bold tracking-tight text-text [text-shadow:0_1px_1px_var(--game-ink),0_0_3px_var(--game-ink)] transition-[translate,scale,filter] disabled:cursor-not-allowed disabled:brightness-75 sm:size-14 sm:text-xs ${
                value === n
                  ? "-translate-y-1 scale-110"
                  : "enabled:hover:-translate-y-0.5"
              }`}
              style={chip(CHIP_LOOKS[i % CHIP_LOOKS.length]!, value === n)}
              data-testid={`rock-paper-scissors.chip.${n}`}
            >
              {amount(n)}
            </button>
          ))}
        </div>
        {!ai && !queued ? (
          <span
            className={`${paleGold} w-full text-center text-xs tracking-normal normal-case xl:w-auto`}
          >
            {t("rock-paper-scissors.queue.waitingCount", { waiting })}
          </span>
        ) : null}
      </StoneBar>
      <button
        type="button"
        disabled={busy || playing || (ai && queued !== undefined)}
        onClick={onPlace}
        // the design's proportions at every size; the lettering is sized by
        // the button, so the longest label (Stop looking) fits its onyx
        className="@container relative isolate flex aspect-[840/297] h-24 shrink-0 items-center justify-center self-center drop-shadow-[0_8px_14px_var(--game-ink)] transition-[translate,filter] enabled:hover:-translate-y-0.5 enabled:hover:brightness-110 enabled:active:translate-y-0.5 disabled:cursor-not-allowed disabled:brightness-[0.6] disabled:saturate-[0.6] sm:h-26 xl:h-28"
        data-sound="heavy"
        data-testid={testId}
      >
        <PlaceBetFace art={art} tier={tier} />
        <span className="text-center font-display text-[length:9.4cqw] leading-none font-bold tracking-wide whitespace-nowrap text-(color:--game-gold-light) uppercase [text-shadow:1px_1px_0_var(--game-gold-deep),-1px_1px_0_var(--game-gold-deep),1px_-1px_0_var(--game-gold-deep),-1px_-1px_0_var(--game-gold-deep),0_3px_4px_var(--game-ink),0_0_14px_var(--game-molten-deep)]">
          {place}
        </span>
      </button>
    </div>
  );
}
