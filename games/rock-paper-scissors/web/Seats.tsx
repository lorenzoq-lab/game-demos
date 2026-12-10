"use client";
// The table's seats, drawn as chairs: an empty one takes the viewer to the
// guest sign-up for that seat; another player's seat opens their player
// card (where, in a lobby, the viewer can challenge them).
import type { SeatView } from "../rules/view";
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
        const ring = selected === i ? "border-accent" : "border-border";
        if (seat === null) {
          const content = (
            <>
              <span className="size-10 rounded-full border border-dashed border-border" />
              <span className="text-sm text-text-muted">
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
                  className={`flex min-h-24 w-full flex-col items-center justify-center gap-1 rounded-md border bg-surface p-2 hover:bg-surface-raised ${ring}`}
                  data-testid={`rock-paper-scissors.seat.${i}`}
                >
                  {content}
                </button>
              ) : (
                <div
                  className={`flex min-h-24 flex-col items-center justify-center gap-1 rounded-md border bg-surface p-2 opacity-60 ${ring}`}
                  data-testid={`rock-paper-scissors.seat.${i}`}
                >
                  {content}
                </div>
              )}
            </li>
          );
        }
        const you = i === yourSeat;
        const clickable = !you && onPlayer;
        const content = (
          <>
            <AvatarShape avatar={seat.avatar} size={40} />
            <span className="max-w-full truncate text-sm font-display">
              {you ? t("rock-paper-scissors.seat.you") : seat.name}
            </span>
            <span
              className={`text-xs ${
                incomingFrom.includes(i) ? "text-accent" : "text-text-muted"
              }`}
            >
              {incomingFrom.includes(i)
                ? t("rock-paper-scissors.seat.challengedYou")
                : t(`rock-paper-scissors.status.${seat.status}`)}
            </span>
          </>
        );
        return (
          <li key={i}>
            {clickable ? (
              <button
                type="button"
                onClick={() => onPlayer(i)}
                aria-label={t("rock-paper-scissors.player.open", {
                  name: seat.name,
                })}
                className={`flex min-h-24 w-full flex-col items-center justify-center gap-1 rounded-md border bg-surface p-2 hover:bg-surface-raised ${ring}`}
                data-testid={`rock-paper-scissors.seat.${i}`}
              >
                {content}
              </button>
            ) : (
              <div
                className={`flex min-h-24 flex-col items-center justify-center gap-1 rounded-md border bg-surface-raised p-2 ${
                  you ? "border-accent" : ring
                }`}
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
