"use client";
// The design's two side boards: Game History (the match's rounds, newest
// first, from the viewer's side) and Payouts (what a win pays at this table,
// and which element beats which).
import type { GameView, RockPaperScissorsView } from "../rules/view";
import { Art, ELEMENT, gold, lettering, type ArtUrl } from "./art";
import { panel, pill, row, Rule } from "./look";
import type { T } from "./shapes";

/** Rounds the history board shows. */
export const HISTORY_ROWS = 5;

function Board({
  title,
  children,
  testId,
}: {
  title: string;
  children: React.ReactNode;
  testId: string;
}) {
  return (
    <section
      className="flex flex-col gap-3 rounded-3xl px-4 pt-4 pb-5"
      style={panel()}
      data-testid={testId}
    >
      <h2 className={`${gold} text-center text-xl uppercase sm:text-2xl`}>
        {title}
      </h2>
      <Rule />
      {children}
    </section>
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
        <p className="py-6 text-center text-sm font-bold text-text-muted">
          {t("rock-paper-scissors.history.empty")}
        </p>
      ) : (
        <ol className="flex flex-col gap-2">
          {rows.map((r) => {
            const you = r.cards[mine]!;
            const them = r.cards[1 - mine]!;
            const outcome =
              r.loser === null ? "tie" : r.loser === mine ? "lose" : "win";
            return (
              <li
                key={r.round}
                className="flex items-center gap-2 rounded-xl px-2 py-1"
                style={row()}
                data-testid={`rock-paper-scissors.history.${r.round}`}
              >
                <Art
                  url={art(ELEMENT[you].icon)}
                  alt={t(`rock-paper-scissors.card.${you}`)}
                  className="h-9 w-9 object-contain text-xs"
                />
                <span className="text-sm font-black text-text-muted">
                  {t("rock-paper-scissors.history.vs")}
                </span>
                <Art
                  url={art(ELEMENT[them].icon)}
                  alt={t(`rock-paper-scissors.card.${them}`)}
                  className="h-9 w-9 object-contain text-xs"
                />
                <span
                  className={`ml-auto flex h-9 min-w-20 items-center justify-center rounded-full px-3 text-sm ${lettering}`}
                  style={pill(outcome)}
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
    <Board
      title={t("rock-paper-scissors.payouts.title")}
      testId="rock-paper-scissors.payouts"
    >
      <dl
        className="flex flex-col divide-y divide-(--game-panel-hi) rounded-xl px-4 py-1"
        style={row()}
      >
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="flex items-baseline justify-between gap-3 py-2"
          >
            <dt className="font-display text-lg font-black text-text">
              {label}
            </dt>
            <dd className={`${gold} text-right text-lg italic`}>{value}</dd>
          </div>
        ))}
      </dl>
      <figure className="flex flex-col items-center gap-1">
        <Art
          url={art("cycle")}
          alt={t("rock-paper-scissors.payouts.cycle")}
          className="w-full rounded-xl text-sm font-bold text-text"
        />
        <figcaption className="text-center text-xs font-bold text-text-muted">
          {t("rock-paper-scissors.payouts.hearts")}
        </figcaption>
      </figure>
    </Board>
  );
}
