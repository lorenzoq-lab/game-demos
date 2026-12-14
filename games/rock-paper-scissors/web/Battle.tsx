"use client";
// The arena, as the Bato Bato Pick design draws it: each side's name on a
// steel ribbon over its card (face down, the design's card backs; face up,
// the fighter), VS in its flames between them, and below, the three
// fighters under the round's timer bar, which also carries the countdown and its
// outcome. Without a match both cards lie face down and the bar says what to
// do next.
import { useState, type CSSProperties } from "react";
import { beats, CARDS, type Card } from "../rules/cards";
import type { GameView } from "../rules/view";
import {
  Art,
  FIGHTER,
  FIGHTERS_SHOWN,
  gold,
  lettering,
  paleGold,
  paleGoldOnScene,
  type ArtUrl,
} from "./art";
import { Bevel, c, glass, mix, Ribbon, TimerBar } from "./look";
import type { T } from "./shapes";

/** Cream capitals with a dark burnt edge: the line on the timer's gold. */
const onFuse =
  "font-display font-bold uppercase tracking-wide text-text leading-tight text-xs sm:text-base [text-shadow:1px_1px_0_var(--game-molten-deep),-1px_1px_0_var(--game-molten-deep),1px_-1px_0_var(--game-molten-deep),-1px_-1px_0_var(--game-molten-deep),0_2px_4px_var(--game-ink)]";

/** The card a card beats, for its "Beats …" line. */
const prey = (card: Card): Card => CARDS.find((other) => beats(card, other))!;

const shadowed =
  "[text-shadow:0_1px_2px_var(--game-ink),0_0_6px_var(--game-ink)]";

function Hearts({ hearts, max, t }: { hearts: number; max: number; t: T }) {
  return (
    <span
      role="img"
      className={`flex gap-1 text-lg leading-none text-(color:--game-heart) ${shadowed}`}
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

/** A card face up: the fighter's name and kind, portrait and hand. */
function Face({
  card,
  lit,
  art,
  t,
}: {
  card: Card;
  lit: boolean;
  art: ArtUrl;
  t: T;
}) {
  const f = FIGHTER[card];
  return (
    <div
      className="@container relative isolate flex h-full w-full flex-col items-center overflow-hidden rounded-[0.7rem]"
      style={glass(lit, 86)}
    >
      <span
        className={`${gold} w-full truncate px-[5%] pt-[8%] text-center text-[length:9cqw] leading-tight uppercase`}
      >
        {t(`rock-paper-scissors.card.${card}`)}
      </span>
      <span
        className={`${paleGold} text-center text-[length:5.6cqw] leading-tight`}
      >
        {t(`rock-paper-scissors.card.${card}.kind`)}
      </span>
      {/* the portrait without its right quarter, where the design's own badge is */}
      <span className="relative mt-[7%] block aspect-[255/146] w-full overflow-hidden">
        <Art
          url={art(f.portrait)}
          className="absolute inset-0 h-full w-full object-cover object-left"
        />
        <span
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background: `linear-gradient(180deg, ${mix("glass", 70)} 0%, transparent 22%, transparent 78%, ${mix("glass", 80)} 100%)`,
          }}
        />
      </span>
      <Art
        url={art(f.hand)}
        className="mt-auto mb-[9%] h-[15%] w-auto drop-shadow-[0_2px_3px_var(--game-ink)]"
      />
      <Bevel lit={lit} />
    </div>
  );
}

/** One side: its name on a ribbon, its card, its hearts and a note under it. */
function Side({
  name,
  card,
  back,
  hearts,
  note,
  dim,
  lit,
  art,
  t,
  testId,
}: {
  name: string;
  /** Face up, or null for face down. */
  card: Card | null;
  back: "backSun" | "backDiamond";
  hearts: { hearts: number; max: number } | null;
  note: string | null;
  dim: boolean;
  lit: boolean;
  art: ArtUrl;
  t: T;
  testId: string;
}) {
  const backUrl = art(back);
  // The last fighter shown stays on the card's face while it turns back face
  // down, so the flip never shows a blank face.
  const [faceCard, setFaceCard] = useState<Card | null>(card);
  if (card !== null && card !== faceCard) setFaceCard(card);
  const turned = card !== null;
  return (
    <div
      className="flex w-[min(36%,11.5rem)] flex-col items-center gap-2"
      data-testid={testId}
    >
      <Ribbon
        lit={lit}
        className={`h-9 w-[112%] ${lettering} sm:h-11 ${
          // a player's name can be long: smaller, so it rarely needs cutting
          name.length > 8 ? "text-xs sm:text-base" : "text-sm sm:text-xl"
        }`}
      >
        <span className="truncate" title={name}>
          {name}
        </span>
      </Ribbon>
      {/* the card turns over on its upright axis, in perspective: the
          fighter on one side, the design's back on the other */}
      <div
        className={`relative aspect-[217/278] w-full transition-[opacity,filter] duration-300 [perspective:60rem] ${
          dim ? "opacity-60 grayscale-[55%]" : ""
        }`}
      >
        <div
          className="relative h-full w-full transition-transform duration-700 ease-[cubic-bezier(0.3,0.1,0.25,1)] [transform-style:preserve-3d] motion-reduce:transition-none"
          style={{ transform: turned ? "rotateY(0deg)" : "rotateY(180deg)" }}
          data-testid={`${testId}.card`}
          data-face={turned ? "up" : "down"}
        >
          <div
            className="absolute inset-0 [backface-visibility:hidden]"
            aria-hidden={!turned}
          >
            {faceCard ? (
              <Face card={faceCard} lit={lit} art={art} t={t} />
            ) : null}
          </div>
          <div
            className="absolute inset-0 [transform:rotateY(180deg)] [backface-visibility:hidden]"
            aria-hidden={turned}
          >
            {backUrl ? (
              <Art
                url={backUrl}
                className="h-full w-full drop-shadow-[0_10px_14px_var(--game-ink)]"
              />
            ) : (
              <span
                className="block h-full w-full rounded-[0.7rem]"
                style={glass()}
              />
            )}
          </div>
        </div>
      </div>
      {hearts ? <Hearts hearts={hearts.hearts} max={hearts.max} t={t} /> : null}
      <span
        className={`min-h-5 text-center text-sm font-bold text-text ${shadowed}`}
      >
        {note}
      </span>
    </div>
  );
}

/** The fighters' opaque glass, where the design's own hand badge is. */
const handBadge: CSSProperties = {
  background: [
    `linear-gradient(180deg, ${mix("shine", 16)} 0%, ${mix("shine", 4)} 38%, transparent 50%)`,
    `linear-gradient(180deg, ${c("glass-hi")}, ${c("glass")})`,
  ].join(", "),
  boxShadow: [
    `0 0 0 1px ${c("ink")}`,
    `inset 0 0 0 1.5px ${mix("steel", 75)}`,
    `inset 0 1px 0 ${mix("steel-light", 70)}`,
    `0 0 8px 2px ${mix("ink", 70)}`,
  ].join(", "),
};

/**
 * A fighter to pick: its name and kind over its portrait, its hand on a
 * glass badge, and the fighter it beats along the foot. Picked, it is lit
 * in gold.
 */
function Fighter({
  card,
  picked,
  ready,
  busy,
  onPick,
  art,
  t,
}: {
  card: Card;
  picked: boolean;
  /** A card can be picked now. */
  ready: boolean;
  busy: boolean;
  onPick: (card: Card) => void;
  art: ArtUrl;
  t: T;
}) {
  const f = FIGHTER[card];
  return (
    <button
      type="button"
      disabled={!ready || busy}
      onClick={() => onPick(card)}
      className={`@container relative isolate flex flex-col overflow-hidden rounded-[0.8rem] transition-[translate,filter] duration-150 enabled:hover:-translate-y-1 enabled:hover:brightness-110 enabled:active:translate-y-0.5 disabled:cursor-not-allowed ${
        ready || picked ? "" : "brightness-[0.85] saturate-[0.85]"
      }`}
      style={glass(picked, 88)}
      data-sound="card"
      data-testid={`rock-paper-scissors.pick.${card}`}
    >
      <span
        className="flex w-full flex-col items-center px-[4%] pt-[4.5%] pb-[1.5%] text-center"
        style={{
          background: `linear-gradient(180deg, ${mix("glass", 85)}, ${mix("glass-hi", 92)})`,
        }}
      >
        <span
          className={`${lettering} max-w-full truncate text-[length:clamp(0.55rem,7.4cqw,1.9rem)] leading-tight`}
        >
          {t(`rock-paper-scissors.card.${card}`)}
        </span>
        <span
          className={`${paleGold} max-w-full truncate text-[length:clamp(0.45rem,3.9cqw,1rem)] leading-tight`}
        >
          {t(`rock-paper-scissors.card.${card}.kind`)}
        </span>
      </span>
      <span className="relative block aspect-[352/146] w-full">
        <Art
          url={art(f.portrait)}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <span
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background: `linear-gradient(180deg, ${mix("glass-hi", 92)} 0%, transparent 26%, transparent 72%, ${mix("glass", 92)} 100%)`,
          }}
        />
        <span
          className="absolute top-[34%] left-[71%] flex h-[64%] w-[28%] flex-col items-center justify-center gap-[4%] rounded-[0.45rem] px-[1%]"
          style={handBadge}
        >
          <Art
            url={art(f.hand)}
            className="h-[44%] w-auto drop-shadow-[0_1px_2px_var(--game-ink)]"
          />
          <span
            className={`${lettering} hidden text-[length:clamp(0.4rem,3.6cqw,0.95rem)] leading-none tracking-normal @min-[9rem]:block`}
          >
            {t(`rock-paper-scissors.card.${card}.hand`)}
          </span>
          <span className="hidden font-body text-[length:max(0.4rem,2.6cqw)] leading-none font-bold text-(color:--game-steel-light) uppercase opacity-90 @min-[14rem]:block">
            {t(`rock-paper-scissors.card.${card}.handNote`)}
          </span>
        </span>
      </span>
      <span
        className={`${lettering} block w-full truncate px-[4%] pt-[1.5%] pb-[3%] text-center text-[length:clamp(0.45rem,3.7cqw,0.95rem)] leading-tight`}
        style={{
          background: `linear-gradient(180deg, ${mix("glass", 92)}, ${mix("ink", 92)})`,
        }}
      >
        {t("rock-paper-scissors.beats", {
          name: t(`rock-paper-scissors.card.${prey(card)}`),
        })}
      </span>
      <Bevel lit={picked} />
    </button>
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
  /** The tab's line without a match: what to do next. */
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

  // The tab's line: the round's state, its outcome, or the match's.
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

  // The timer bar: the share of the round's time left while it counts down,
  // else full.
  const timeLeft =
    round && !showReveal && now >= round.opensAt
      ? (round.deadline - now) / (round.deadline - round.opensAt)
      : 1;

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
  // The round's winner is lit, its loser dimmed, while the reveal shows.
  const shown = reveal !== null && (showReveal || game?.phase === "ended");
  const litSide = shown && reveal.loser !== null ? 1 - reveal.loser : -1;
  const dimSide = reveal !== null && showReveal ? (reveal.loser ?? -1) : -1;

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
  const caption = game
    ? [
        round ? t("rock-paper-scissors.round", { round: round.number }) : null,
        pot !== null ? t("rock-paper-scissors.pot", { amount: pot }) : null,
      ]
        .filter((part) => part !== null)
        .join(" · ")
    : "";

  const side = (s: number, back: "backSun" | "backDiamond") => (
    <Side
      name={nameOf(s)}
      card={faceOf(s)}
      back={back}
      hearts={game ? { hearts: game.hearts[s]!, max: game.heartsMax } : null}
      note={noteOf(s)}
      dim={dimSide === s}
      lit={litSide === s}
      art={art}
      t={t}
      testId={`rock-paper-scissors.side.${s}`}
    />
  );

  return (
    <div
      className="flex flex-col items-center gap-4"
      data-testid="rock-paper-scissors.battle"
    >
      <div className="flex w-full items-center justify-center gap-[2%]">
        {side(mine, "backSun")}
        <div className="flex w-[min(20%,7.5rem)] shrink-0 flex-col items-center gap-2">
          <Art
            url={art("vs")}
            alt={t("rock-paper-scissors.vs")}
            className={`w-full object-contain drop-shadow-[0_0_18px_var(--game-ember-deep)] ${lettering} text-center text-4xl`}
          />
          {caption ? (
            <p
              className={`${paleGoldOnScene} text-center text-[0.65rem] leading-snug sm:text-xs`}
            >
              {caption}
            </p>
          ) : null}
        </div>
        {side(theirs, "backDiamond")}
      </div>

      {game && reveal && (showReveal || game.phase === "ended") ? (
        <span className="sr-only">
          {[0, 1].map((s) => (
            <span key={s} data-testid={`rock-paper-scissors.reveal.${s}`}>
              {t(`rock-paper-scissors.card.${reveal.cards[s]!}`)}
            </span>
          ))}
        </span>
      ) : null}

      <div className="flex w-full flex-col items-center">
        <TimerBar
          art={art}
          left={timeLeft}
          lit={game?.phase === "in_round"}
          aria-live="polite"
          className={`-mb-1 w-[min(100%,44rem)] text-center ${onFuse}`}
          data-testid="rock-paper-scissors.status"
        >
          {resultLine ? (
            <span
              className={
                game?.yourPayout
                  ? "text-(color:--game-ember-hot) [text-shadow:0_0_10px_var(--game-ember),0_2px_2px_var(--game-ink)]"
                  : ""
              }
              data-testid="rock-paper-scissors.result"
            >
              {resultLine}
            </span>
          ) : (
            <span>{line}</span>
          )}
        </TimerBar>
        <div className="grid w-full grid-cols-3 gap-[2%]">
          {FIGHTERS_SHOWN.map((card) => (
            <Fighter
              key={card}
              card={card}
              picked={round?.yourPick === card}
              ready={canPick}
              busy={busy}
              onPick={onPick}
              art={art}
              t={t}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
