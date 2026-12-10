"use client";
// A match on screen: both sides with their hearts, the round's countdown,
// the cards to pick from, the reveal, and the result once it is over.
import { CARDS, type Card } from "../rules/cards";
import type { GameView } from "../rules/view";
import { AvatarShape, CARD_GLYPHS, type T } from "./shapes";

function Hearts({ hearts, max, t }: { hearts: number; max: number; t: T }) {
  return (
    <span
      className="flex gap-1 text-(color:--game-heart)"
      aria-label={t("rock-paper-scissors.hearts", { hearts, max })}
    >
      {Array.from({ length: max }, (_, i) => (
        <span
          key={i}
          aria-hidden="true"
          className={i < hearts ? "" : "opacity-25"}
        >
          {"♥"}
        </span>
      ))}
    </span>
  );
}

export function CardFace({ card, t }: { card: Card; t: T }) {
  return (
    <span className="flex flex-col items-center gap-1">
      <span aria-hidden="true" className="text-4xl">
        {CARD_GLYPHS[card]}
      </span>
      <span className="text-sm">{t(`rock-paper-scissors.card.${card}`)}</span>
    </span>
  );
}

export function Battle({
  game,
  now,
  busy,
  onPick,
  t,
}: {
  game: GameView;
  now: number;
  busy: boolean;
  onPick: (card: Card) => void;
  t: T;
}) {
  const round = game.round;
  const mine = game.yourSide === -1 ? 0 : game.yourSide;
  const theirs = 1 - mine;
  const reveal = game.lastRound;
  const showReveal = reveal !== null && (!round || now < round.opensAt);
  const nameOf = (side: number) => {
    const s = game.sides[side]!;
    if (s.ai) return t("rock-paper-scissors.ai.name");
    return side === game.yourSide ? t("rock-paper-scissors.seat.you") : s.name;
  };

  let status: string | null = null;
  if (round) {
    if (now < round.opensAt) status = t("rock-paper-scissors.round.starting");
    else if (round.yourPick)
      status = t("rock-paper-scissors.round.locked", {
        card: t(`rock-paper-scissors.card.${round.yourPick}`),
      });
    else {
      const seconds = Math.max(0, Math.ceil((round.deadline - now) / 1000));
      status = t("rock-paper-scissors.round.pick", { seconds });
    }
  }

  let revealLine: string | null = null;
  if (reveal && showReveal) {
    if (reveal.loser === null) revealLine = t("rock-paper-scissors.reveal.tie");
    else
      revealLine = t(
        reveal.loser === mine
          ? "rock-paper-scissors.reveal.youLost"
          : "rock-paper-scissors.reveal.youWon"
      );
  }

  let resultLine: string | null = null;
  if (game.phase === "ended") {
    if (game.winner === null)
      resultLine = t("rock-paper-scissors.result.refund");
    else if (game.yourPayout !== null)
      resultLine =
        game.yourPayout > 0
          ? t("rock-paper-scissors.result.won", { amount: game.yourPayout })
          : t("rock-paper-scissors.result.lost");
  }

  const sideBox = (index: number) => {
    const s = game.sides[index]!;
    return (
      <div
        className="flex flex-1 flex-col items-center gap-2 rounded-md border border-border bg-surface p-4 text-center"
        data-testid={`rock-paper-scissors.side.${index}`}
      >
        <AvatarShape avatar={s.avatar} />
        <span className="font-display">{nameOf(index)}</span>
        <Hearts hearts={game.hearts[index]!} max={game.heartsMax} t={t} />
        {round && index !== mine && now >= round.opensAt ? (
          <span className="text-sm text-text-muted">
            {t(
              round.locked[index]
                ? "rock-paper-scissors.round.opponentLocked"
                : "rock-paper-scissors.round.opponentThinking"
            )}
          </span>
        ) : null}
        {reveal && showReveal ? (
          <span
            className={reveal.loser === index ? "opacity-60" : ""}
            data-testid={`rock-paper-scissors.reveal.${index}`}
          >
            <CardFace card={reveal.cards[index]!} t={t} />
            {reveal.autoPicked[index] ? (
              <span className="text-xs text-text-muted">
                {t("rock-paper-scissors.reveal.auto")}
              </span>
            ) : null}
          </span>
        ) : null}
      </div>
    );
  };

  const canPick =
    game.yourSide !== -1 &&
    round !== null &&
    round.yourPick === null &&
    now >= round.opensAt;

  return (
    <div
      className="flex flex-col gap-4"
      data-testid="rock-paper-scissors.battle"
    >
      <p className="text-center text-text-muted">
        {[
          round
            ? t("rock-paper-scissors.round", { round: round.number })
            : null,
          game.stakes[0] > 0
            ? t("rock-paper-scissors.pot", {
                amount: game.sides[1]!.ai
                  ? game.stakes[0] * 2
                  : game.stakes[0] + game.stakes[1],
              })
            : null,
        ]
          .filter((part) => part !== null)
          .join(" \u00b7 ")}
      </p>
      <div className="flex items-stretch gap-3">
        {sideBox(mine)}
        {sideBox(theirs)}
      </div>
      <div
        aria-live="polite"
        className="flex min-h-12 flex-col items-center justify-center gap-1 text-center"
        data-testid="rock-paper-scissors.status"
      >
        {revealLine ? <p className="text-lg">{revealLine}</p> : null}
        {status ? <p className="text-lg">{status}</p> : null}
        {resultLine ? (
          <p
            className={`font-display text-2xl ${
              game.yourPayout ? "text-success" : ""
            }`}
            data-testid="rock-paper-scissors.result"
          >
            {resultLine}
            {game.reason === "forfeit_afk" && game.winner !== null
              ? ` (${t("rock-paper-scissors.result.afk")})`
              : null}
          </p>
        ) : null}
      </div>
      {canPick ? (
        <div className="grid grid-cols-3 gap-3">
          {CARDS.map((card) => (
            <button
              key={card}
              type="button"
              disabled={busy}
              onClick={() => onPick(card)}
              className="flex min-h-24 items-center justify-center rounded-md bg-accent p-3 text-accent-text disabled:opacity-60"
              data-testid={`rock-paper-scissors.pick.${card}`}
            >
              <CardFace card={card} t={t} />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
