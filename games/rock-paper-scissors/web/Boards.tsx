"use client";
// The design's two side boards, in liquid glass with filigree corners: Game
// History (the match's rounds, newest first, from the viewer's side: the two
// fighters' heads and the outcome's badge) and Payouts (what a win pays at
// this table, with the candles burning on its rim, and which fighter beats
// which).
import type { ReactNode } from "react";
import type { Card } from "../rules/cards";
import type { GameView, RockPaperScissorsView } from "../rules/view";
import { Art, FIGHTER, gold, lettering, paleGold, type ArtUrl } from "./art";
import { badge, Glass, mix, Rule } from "./look";
import type { T } from "./shapes";

/** Rounds the history board shows. */
export const HISTORY_ROWS = 5;

/** The thin line between a board's rows. */
const divider = { borderColor: mix("steel-low", 55) };

function Board({
  title,
  crown,
  children,
  testId,
}: {
  title: string;
  /** What stands on the board's top edge. */
  crown?: ReactNode;
  children: ReactNode;
  testId: string;
}) {
  return (
    <Glass
      as="section"
      ornate
      className="flex flex-col gap-2 px-4 pt-5 pb-4 sm:px-5"
      data-testid={testId}
    >
      {crown}
      <h2
        className={`${gold} text-center text-xl tracking-wide uppercase sm:text-2xl`}
      >
        {title}
      </h2>
      <Rule />
      {children}
    </Glass>
  );
}

/** A fighter's head, or its name until the picture loads. */
function Head({ card, art, t }: { card: Card; art: ArtUrl; t: T }) {
  return (
    <Art
      url={art(FIGHTER[card].head)}
      alt={t(`rock-paper-scissors.card.${card}`)}
      className="size-10 shrink-0 object-contain text-[0.6rem] leading-tight font-bold text-text drop-shadow-[0_2px_2px_var(--game-ink)] sm:size-12"
    />
  );
}

export function HistoryBoard({
  game,
  art,
  t,
}: {
  game: GameView | null;
  art: ArtUrl;
  t: T;
}) {
  const mine = game && game.yourSide !== -1 ? game.yourSide : 0;
  const rows = (game?.history ?? []).slice(0, HISTORY_ROWS);
  return (
    <Board
      title={t("rock-paper-scissors.history.title")}
      testId="rock-paper-scissors.history"
    >
      {rows.length === 0 ? (
        <p className={`${paleGold} py-6 text-center text-sm`}>
          {t("rock-paper-scissors.history.empty")}
        </p>
      ) : (
        <ol className="flex flex-col">
          {rows.map((r) => {
            const you = r.cards[mine]!;
            const them = r.cards[1 - mine]!;
            const outcome =
              r.loser === null ? "tie" : r.loser === mine ? "lose" : "win";
            return (
              <li
                key={r.round}
                className="flex items-center gap-2 border-b py-1.5 last:border-b-0"
                style={divider}
                data-testid={`rock-paper-scissors.history.${r.round}`}
              >
                <Head card={you} art={art} t={t} />
                <span className={`${paleGold} text-sm`}>
                  {t("rock-paper-scissors.history.vs")}
                </span>
                <Head card={them} art={art} t={t} />
                <span
                  className={`ml-auto flex h-9 min-w-20 items-center justify-center rounded-lg px-3 text-base sm:h-10 sm:min-w-24 sm:text-lg ${lettering}`}
                  style={badge(outcome)}
                >
                  {t(`rock-paper-scissors.history.${outcome}`)}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </Board>
  );
}

/** The candles on the payouts board's rim, as the design stands them. */
function Candles({ art }: { art: ArtUrl }) {
  return (
    <>
      <Art
        url={art("candleLeft")}
        className="pointer-events-none absolute bottom-full left-[12%] w-[min(19%,4.4rem)] translate-y-[8%] select-none"
      />
      <Art
        url={art("candlesRight")}
        className="pointer-events-none absolute right-[3%] bottom-full w-[min(30%,6.9rem)] translate-y-[6%] select-none"
      />
    </>
  );
}

/** Who beats whom, round the cycle: rock, scissors, paper, rock again. */
const CYCLE: readonly Card[] = ["rock", "scissors", "paper", "rock"];

export function PayoutsBoard({
  view,
  art,
  t,
}: {
  view: RockPaperScissorsView;
  art: ArtUrl;
  t: T;
}) {
  const rows: [string, string][] = [
    [
      t("rock-paper-scissors.payouts.win"),
      t(
        view.kind === "ai"
          ? "rock-paper-scissors.payouts.winAi"
          : "rock-paper-scissors.payouts.winPot"
      ),
    ],
    [
      t("rock-paper-scissors.payouts.timeout"),
      t("rock-paper-scissors.payouts.refund"),
    ],
  ];
  return (
    // room above the board for its candles
    <div className="pt-[5.5rem]">
      <Board
        title={t("rock-paper-scissors.payouts.title")}
        crown={<Candles art={art} />}
        testId="rock-paper-scissors.payouts"
      >
        <dl className="flex flex-col px-1">
          {rows.map(([label, value], i) => (
            <div
              key={label}
              className="flex items-baseline justify-between gap-3 border-b py-2.5 last:border-b-0"
              style={divider}
            >
              <dt className="font-body text-lg font-bold text-text [text-shadow:0_1px_2px_var(--game-ink)] sm:text-xl">
                {label}
              </dt>
              <dd
                className={`${gold} text-right text-lg sm:text-xl ${i > 0 ? "italic" : ""}`}
              >
                {value}
              </dd>
            </div>
          ))}
        </dl>
        <figure className="flex flex-col items-center gap-1.5 pt-1">
          <div
            role="img"
            aria-label={t("rock-paper-scissors.payouts.cycle")}
            className="flex items-center justify-center gap-0.5"
          >
            {CYCLE.map((card, i) => (
              <span key={i} className="flex items-center gap-0.5">
                {i > 0 ? (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 8 12"
                    className="h-3 w-2 text-(color:--game-gold)"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.6}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M2 2 L6 6 L2 10" />
                  </svg>
                ) : null}
                <Art
                  url={art(FIGHTER[card].head)}
                  className={`size-9 object-contain drop-shadow-[0_2px_2px_var(--game-ink)] ${
                    i === CYCLE.length - 1 ? "opacity-60" : ""
                  }`}
                />
              </span>
            ))}
          </div>
          <figcaption className="text-center text-xs font-bold text-text-muted [text-shadow:0_1px_2px_var(--game-ink)]">
            {t("rock-paper-scissors.payouts.hearts")}
          </figcaption>
        </figure>
      </Board>
    </div>
  );
}
