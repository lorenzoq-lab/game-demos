"use client";
// The arena, as the Elements Duel design draws it: the two sides' ribbons
// and cards with VS between them, the "Choose your hand" ribbon that also
// carries the round's countdown and outcome, and the three hand buttons.
// Without a match it shows both cards face down, and the line says what to
// do next.
import { CARDS, type Card } from "../rules/cards";
import type { GameView } from "../rules/view";
import { Art, ELEMENT, lettering, type ArtUrl } from "./art";
import { card as cardLook, gem, Ribbon } from "./look";
import type { T } from "./shapes";

function Hearts({ hearts, max, t }: { hearts: number; max: number; t: T }) {
  return (
    <span
      className="flex gap-1 text-lg text-(color:--game-heart) [text-shadow:0_1px_0_var(--game-ink)]"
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

/** One side: its ribbon (name), its card, its hearts and a note under it. */
function Side({
  name,
  card,
  hearts,
  note,
  dim,
  art,
  t,
  testId,
}: {
  name: string;
  /** Face up, or null for face down. */
  card: Card | null;
  hearts: { hearts: number; max: number } | null;
  note: string | null;
  dim: boolean;
  art: ArtUrl;
  t: T;
  testId: string;
}) {
  return (
    <div
      className="flex w-[min(42%,15rem)] flex-col items-center gap-2"
      data-testid={testId}
    >
      <Ribbon
        className={`h-10 w-[88%] ${lettering} text-sm sm:h-12 sm:text-lg`}
      >
        <span className="truncate">{name}</span>
      </Ribbon>
      <div
        className={`relative flex aspect-[262/266] w-full items-center justify-center rounded-2xl transition-opacity ${
          dim ? "opacity-60" : ""
        }`}
        style={cardLook(card ? ELEMENT[card].tint : null)}
      >
        {card ? (
          <Art
            url={art(ELEMENT[card].iconBig)}
            alt={t(`rock-paper-scissors.card.${card}`)}
            className={`h-[70%] w-auto object-contain drop-shadow-[0_6px_8px_var(--game-ink)] ${lettering} text-2xl`}
          />
        ) : (
          <span
            aria-hidden="true"
            className={`${lettering} text-6xl opacity-80`}
          >
            ?
          </span>
        )}
      </div>
      {hearts ? <Hearts hearts={hearts.hearts} max={hearts.max} t={t} /> : null}
      <span className="min-h-5 text-center text-sm font-bold text-text [text-shadow:0_1px_2px_var(--game-ink)]">
        {note}
      </span>
    </div>
  );
}

export function Arena({
  game,
  opponent,
  hint,
  now,
  busy,
  onPick,
  art,
  t,
}: {
  /** The viewer's running or last match, if any. */
  game: GameView | null;
  /** The other side's name without a match: the dealer at the AI's tables. */
  opponent: string;
  /** The ribbon's line without a match: what to do next. */
  hint: string;
  now: number;
  busy: boolean;
  onPick: (card: Card) => void;
  art: ArtUrl;
  t: T;
}) {
  const round = game?.round ?? null;
  const mine = game && game.yourSide !== -1 ? game.yourSide : 0;
  const theirs = 1 - mine;
  const reveal = game?.lastRound ?? null;
  const showReveal = reveal !== null && (!round || now < round.opensAt);

  const nameOf = (side: number) => {
    if (!game)
      return side === mine ? t("rock-paper-scissors.seat.you") : opponent;
    const s = game.sides[side]!;
    if (s.ai) return t("rock-paper-scissors.ai.name");
    return side === game.yourSide ? t("rock-paper-scissors.seat.you") : s.name;
  };

  // The ribbon's line: the round's state, its outcome, or the match's.
  let line = hint;
  let resultLine: string | null = null;
  if (game) {
    if (game.phase === "ended") {
      if (game.winner === null)
        resultLine = t("rock-paper-scissors.result.refund");
      else if (game.yourPayout !== null)
        resultLine =
          game.yourPayout > 0
            ? t("rock-paper-scissors.result.won", { amount: game.yourPayout })
            : t("rock-paper-scissors.result.lost");
      if (resultLine && game.reason === "forfeit_afk" && game.winner !== null)
        resultLine += ` (${t("rock-paper-scissors.result.afk")})`;
      line = resultLine ?? hint;
    } else if (reveal && showReveal) {
      line =
        reveal.loser === null
          ? t("rock-paper-scissors.reveal.tie")
          : t(
              reveal.loser === mine
                ? "rock-paper-scissors.reveal.youLost"
                : "rock-paper-scissors.reveal.youWon"
            );
    } else if (round) {
      if (now < round.opensAt) line = t("rock-paper-scissors.round.starting");
      else if (round.yourPick)
        line = t("rock-paper-scissors.round.locked", {
          card: t(`rock-paper-scissors.card.${round.yourPick}`),
        });
      else
        line = t("rock-paper-scissors.round.pick", {
          seconds: Math.max(0, Math.ceil((round.deadline - now) / 1000)),
        });
    }
  }

  // What each card shows: the reveal, else the viewer's own pick.
  const faceOf = (side: number): Card | null => {
    if (reveal && (showReveal || game?.phase === "ended"))
      return reveal.cards[side]!;
    if (side === mine && round?.yourPick) return round.yourPick;
    return null;
  };
  const noteOf = (side: number): string | null => {
    if (reveal && showReveal && reveal.autoPicked[side])
      return t("rock-paper-scissors.reveal.auto");
    if (side !== mine && round && !showReveal && now >= round.opensAt)
      return t(
        round.locked[side]
          ? "rock-paper-scissors.round.opponentLocked"
          : "rock-paper-scissors.round.opponentThinking"
      );
    return null;
  };

  const canPick =
    game !== null &&
    game.yourSide !== -1 &&
    round !== null &&
    round.yourPick === null &&
    now >= round.opensAt;

  const pot =
    game && game.stakes[0] > 0
      ? game.sides[1]!.ai
        ? game.stakes[0] * 2
        : game.stakes[0] + game.stakes[1]
      : null;

  return (
    <div
      className="flex flex-col items-center gap-3"
      data-testid="rock-paper-scissors.battle"
    >
      {game ? (
        <p className="text-sm font-bold text-text [text-shadow:0_1px_2px_var(--game-ink)]">
          {[
            round
              ? t("rock-paper-scissors.round", { round: round.number })
              : null,
            pot !== null ? t("rock-paper-scissors.pot", { amount: pot }) : null,
          ]
            .filter((part) => part !== null)
            .join(" · ")}
        </p>
      ) : null}

      <div className="flex w-full items-center justify-center gap-[3%]">
        <Side
          name={nameOf(mine)}
          card={faceOf(mine)}
          hearts={
            game ? { hearts: game.hearts[mine]!, max: game.heartsMax } : null
          }
          note={noteOf(mine)}
          dim={reveal !== null && showReveal && reveal.loser === mine}
          art={art}
          t={t}
          testId={`rock-paper-scissors.side.${mine}`}
        />
        <Art
          url={art("vs")}
          alt="VS"
          className={`w-[min(14%,6rem)] shrink-0 object-contain ${lettering} text-3xl`}
        />
        <Side
          name={nameOf(theirs)}
          card={faceOf(theirs)}
          hearts={
            game ? { hearts: game.hearts[theirs]!, max: game.heartsMax } : null
          }
          note={noteOf(theirs)}
          dim={reveal !== null && showReveal && reveal.loser === theirs}
          art={art}
          t={t}
          testId={`rock-paper-scissors.side.${theirs}`}
        />
      </div>

      {game && reveal && (showReveal || game.phase === "ended") ? (
        <span className="sr-only">
          {[0, 1].map((side) => (
            <span key={side} data-testid={`rock-paper-scissors.reveal.${side}`}>
              {t(`rock-paper-scissors.card.${reveal.cards[side]!}`)}
            </span>
          ))}
        </span>
      ) : null}

      <Ribbon
        aria-live="polite"
        className={`min-h-14 w-[min(100%,40rem)] py-2 text-center ${lettering} text-base sm:text-xl`}
        data-testid="rock-paper-scissors.status"
      >
        {resultLine ? (
          <span
            className={game?.yourPayout ? "text-(color:--game-gold)" : ""}
            data-testid="rock-paper-scissors.result"
          >
            {resultLine}
          </span>
        ) : (
          <span>{line}</span>
        )}
      </Ribbon>

      <div className="grid w-full grid-cols-3 gap-[2%]">
        {CARDS.map((card) => (
          <button
            key={card}
            type="button"
            disabled={!canPick || busy}
            onClick={() => onPick(card)}
            className={`relative flex aspect-[370/235] flex-col items-center justify-center gap-[4%] rounded-[1.75rem] pt-[3%] transition-[translate,filter] enabled:hover:-translate-y-1 enabled:active:translate-y-0.5 disabled:cursor-not-allowed ${
              round?.yourPick === card
                ? "outline-4 outline-offset-4 outline-(--game-gold)"
                : ""
            } ${canPick ? "" : "brightness-90"}`}
            style={gem(ELEMENT[card].tint)}
            data-testid={`rock-paper-scissors.pick.${card}`}
          >
            <Art
              url={art(ELEMENT[card].iconBig)}
              className="h-[46%] w-auto object-contain drop-shadow-[0_3px_3px_var(--game-ink)]"
            />
            <span className={`${lettering} text-lg sm:text-3xl`}>
              {t(`rock-paper-scissors.card.${card}`)}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
