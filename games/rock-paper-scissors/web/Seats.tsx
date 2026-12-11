"use client";
// The table's seats, drawn as chairs: an empty one takes the viewer to the
// guest sign-up for that seat; another player's seat opens their player
// card (where the viewer can challenge them). Hovering a player who is
// waiting for a quick match shows the stake they're waiting at.
import type { SeatView } from "../rules/view";
import { amount } from "./art";
import { glass, tile } from "./look";
import { AvatarShape, type T } from "./shapes";

export function Seats({
  seats,
  yourSeat,
  selected,
  onEmpty,
  onPlayer,
  incomingFrom,
  t,
}: {
  seats: (SeatView | null)[];
  yourSeat: number;
  /** The seat whose sign-up or challenge form is open. */
  selected: number | null;
  /** An empty seat was clicked (only offered while not seated). */
  onEmpty: ((seat: number) => void) | null;
  /** Another player's seat was clicked (offered once the viewer is seated). */
  onPlayer: ((seat: number) => void) | null;
  /** Seats whose player has challenged the viewer. */
  incomingFrom: readonly number[];
  t: T;
}) {
  return (
    <ol
      className={`grid gap-3 ${
        seats.length > 8
          ? "grid-cols-4 sm:grid-cols-8"
          : seats.length > 1
            ? "grid-cols-2 sm:grid-cols-4"
            : "grid-cols-1"
      }`}
      data-testid="rock-paper-scissors.seats"
    >
      {seats.map((seat, i) => {
        if (seat === null) {
          const content = (
            <>
              <span className="size-8 rounded-full border-2 border-dashed border-(--game-steel) opacity-70 sm:size-10" />
              <span className="text-xs font-bold text-text-muted sm:text-sm">
                {onEmpty
                  ? t("rock-paper-scissors.seat.take")
                  : t("rock-paper-scissors.seat.empty")}
              </span>
            </>
          );
          return (
            <li key={i}>
              {onEmpty ? (
                <button
                  type="button"
                  onClick={() => onEmpty(i)}
                  className="flex min-h-20 w-full flex-col items-center justify-center gap-1 rounded-xl p-2 transition-[translate,filter] hover:-translate-y-0.5 hover:brightness-125 sm:min-h-24"
                  style={tile(selected === i)}
                  data-testid={`rock-paper-scissors.seat.${i}`}
                >
                  {content}
                </button>
              ) : (
                <div
                  className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-xl p-2 opacity-60 sm:min-h-24"
                  style={tile(selected === i)}
                  data-testid={`rock-paper-scissors.seat.${i}`}
                >
                  {content}
                </div>
              )}
            </li>
          );
        }
        const you = i === yourSeat;
        // the resident AI goes by the dealer's name, and takes every challenge
        const name = seat.ai ? t("rock-paper-scissors.ai.name") : seat.name;
        const clickable = !you && onPlayer;
        const content = (
          <>
            <AvatarShape avatar={seat.avatar} size={40} />
            <span className="max-w-full truncate font-display text-sm font-bold text-text [text-shadow:0_1px_2px_var(--game-ink)]">
              {you ? t("rock-paper-scissors.seat.you") : name}
            </span>
            <span
              className={`text-xs ${
                incomingFrom.includes(i)
                  ? "font-bold text-(color:--game-ember-hot)"
                  : "text-text-muted"
              }`}
            >
              {incomingFrom.includes(i)
                ? t("rock-paper-scissors.seat.challengedYou")
                : seat.ai
                  ? t("rock-paper-scissors.status.resident")
                  : t(`rock-paper-scissors.status.${seat.status}`)}
            </span>
          </>
        );
        const waitingAt =
          seat.stake !== null ? (
            <span
              role="tooltip"
              id={`rps-seat-${i}-stake`}
              className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 hidden -translate-x-1/2 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap text-text group-focus-within:block group-hover:block"
              style={glass(false, 92)}
              data-testid={`rock-paper-scissors.seat.${i}.stake`}
            >
              {t("rock-paper-scissors.seat.lookingAt", {
                stake: amount(seat.stake),
              })}
            </span>
          ) : null;
        return (
          <li key={i} className="group relative">
            {waitingAt}
            {clickable ? (
              <button
                type="button"
                onClick={() => onPlayer(i)}
                aria-label={t("rock-paper-scissors.player.open", {
                  name,
                })}
                aria-describedby={
                  seat.stake !== null ? `rps-seat-${i}-stake` : undefined
                }
                className="flex min-h-20 w-full flex-col items-center justify-center gap-1 rounded-xl p-2 transition-[translate,filter] hover:-translate-y-0.5 hover:brightness-125 sm:min-h-24"
                style={tile(selected === i)}
                data-testid={`rock-paper-scissors.seat.${i}`}
              >
                {content}
              </button>
            ) : (
              <div
                className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-xl p-2 sm:min-h-24"
                style={tile(you || selected === i)}
                data-testid={`rock-paper-scissors.seat.${i}`}
              >
                {content}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
