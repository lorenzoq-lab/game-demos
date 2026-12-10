"use client";
// The design's bet bar: the amount with minus and plus, chips that set it,
// and the Place Bet button. At the AI's tables it plays a match for the
// amount; at the quick-match table the chips are the queues' stakes and the
// button joins (or leaves) the queue.
import type { RockPaperScissorsView } from "../rules/view";
import { amount, Art, lettering, type ArtUrl } from "./art";
import { CHIP_TINTS, chip, gem, panel, well } from "./look";
import type { Send } from "./Challenges";
import type { T } from "./shapes";

/** The AI's tables' chips: five handy wagers within the limits. */
export function aiChips(limits: RockPaperScissorsView["limits"]): number[] {
  const { wagerMin: min, wagerMax: max, wagerStep: step } = limits;
  const picks = [min, min * 2, min * 3, Math.round(max / 2 / step) * step, max];
  return [...new Set(picks.filter((n) => n >= min && n <= max))];
}

function RoundButton({
  art,
  label,
  disabled,
  onClick,
  testId,
}: {
  art: string | null;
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
      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-2xl font-black text-accent-text transition-transform enabled:hover:scale-105 disabled:opacity-50 sm:h-14 sm:w-14"
      data-testid={testId}
    >
      {art ? (
        <Art
          url={art}
          className="h-full w-full drop-shadow-[0_2px_2px_var(--game-ink)]"
        />
      ) : (
        label
      )}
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
  t,
}: {
  view: RockPaperScissorsView;
  /** The amount picked: the AI's wager, or the queue's stake. */
  value: number;
  onValue: (n: number) => void;
  busy: boolean;
  send: Send;
  art: ArtUrl;
  t: T;
}) {
  const ai = view.kind === "ai";
  const me = view.seats[view.yourSeat];
  const queued = view.queue.find((q) => q.you);
  const playing =
    me?.status === "playing" || view.yourGame?.phase === "in_round";
  const chips = ai ? aiChips(view.limits) : view.queue.map((q) => q.stake);
  const { wagerMin, wagerMax, wagerStep } = view.limits;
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
    place = t("rock-paper-scissors.bet.find");
    onPlace = () => void send({ type: "queue", amount: value });
    testId = `rock-paper-scissors.queue.${value}`;
  }

  return (
    <div
      className="flex flex-col items-stretch gap-3 lg:flex-row lg:items-center"
      data-testid="rock-paper-scissors.bet"
    >
      <div
        className="flex min-h-20 flex-1 flex-wrap items-center justify-center gap-2 rounded-[2.5rem] px-5 py-2 sm:gap-3"
        style={panel()}
      >
        <span
          className={`${lettering} hidden text-base text-(color:--game-gold) sm:inline`}
        >
          {t(
            ai
              ? "rock-paper-scissors.bet.amount"
              : "rock-paper-scissors.bet.stake"
          )}
        </span>
        <RoundButton
          art={art("buttonMinus")}
          label={t("rock-paper-scissors.bet.less")}
          disabled={locked || (ai ? value <= wagerMin : index <= 0)}
          onClick={() => step(-1)}
          testId="rock-paper-scissors.bet.less"
        />
        <output
          className="flex h-12 min-w-36 items-center justify-center rounded-full px-4 font-display text-xl font-black text-text sm:h-14 sm:text-2xl"
          style={well()}
          data-testid="rock-paper-scissors.wager"
        >
          {queued
            ? t("rock-paper-scissors.queue.waiting", {
                stake: amount(queued.stake),
              })
            : t("rock-paper-scissors.bet.chips", { amount: amount(value) })}
        </output>
        <RoundButton
          art={art("buttonPlus")}
          label={t("rock-paper-scissors.bet.more")}
          disabled={
            locked || (ai ? value >= wagerMax : index >= chips.length - 1)
          }
          onClick={() => step(1)}
          testId="rock-paper-scissors.bet.more"
        />
        <div className="flex items-center gap-1 sm:gap-2">
          {chips.map((n, i) => {
            const look = CHIP_TINTS[i % CHIP_TINTS.length]!;
            return (
              <button
                key={n}
                type="button"
                aria-pressed={value === n}
                disabled={locked}
                onClick={() => onValue(n)}
                className={`flex h-12 w-12 items-center justify-center rounded-full font-display text-[0.7rem] font-black tracking-tight transition-transform disabled:cursor-not-allowed disabled:brightness-90 sm:h-14 sm:w-14 sm:text-xs ${
                  look.dark
                    ? "text-(color:--game-ink)"
                    : "text-text [text-shadow:0_1px_1px_var(--game-ink)]"
                } ${
                  value === n
                    ? "-translate-y-1 scale-110 outline-3 outline-offset-2 outline-(--game-gold)"
                    : "enabled:hover:-translate-y-0.5"
                }`}
                style={chip(look.tint)}
                data-testid={`rock-paper-scissors.chip.${n}`}
              >
                {amount(n)}
              </button>
            );
          })}
        </div>
        {!ai && !queued ? (
          <span className="w-full text-center text-xs font-bold text-text-muted lg:w-auto">
            {t("rock-paper-scissors.queue.waitingCount", { waiting })}
          </span>
        ) : null}
      </div>
      <button
        type="button"
        disabled={busy || playing || (ai && queued !== undefined)}
        onClick={onPlace}
        className={`flex min-h-20 items-center justify-center rounded-full px-10 transition-transform enabled:hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:brightness-75 lg:w-[30%] ${lettering} text-2xl sm:text-3xl`}
        style={gem("magenta", { lift: 4 })}
        data-testid={testId}
      >
        <span
          aria-hidden="true"
          className="mr-3 text-base text-(color:--game-gold)"
        >
          {"✦"}
        </span>
        {place}
        <span
          aria-hidden="true"
          className="ml-3 text-base text-(color:--game-gold)"
        >
          {"✦"}
        </span>
      </button>
    </div>
  );
}
