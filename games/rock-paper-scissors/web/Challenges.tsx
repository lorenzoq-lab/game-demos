"use client";
// Challenging another player: clicking their seat opens their player card;
// in a lobby or at the quick-match table its "Challenge" button opens the
// wager form; the challenged player gets a prompt to accept or decline (a
// player waiting in the queue leaves it by accepting). The challenger's own
// challenge shows while it waits.
import { useState } from "react";
import type { PanelProps } from "@game-demos/shared/panel";
import type { RockPaperScissorsView, SeatView } from "../rules/view";
import { amount, lettering } from "./art";
import { Bevel, glass, glassCard, goldButton, plateButton } from "./look";
import { AvatarShape, type T } from "./shapes";
import { offeredLimits } from "./stakes";

export type Send = (
  action: Parameters<PanelProps<RockPaperScissorsView>["act"]>[0]
) => Promise<void>;

const secondsLeft = (at: number, now: number) =>
  Math.max(0, Math.ceil((at - now) / 1000));

/** Why the viewer can't challenge this player right now, if they can't. */
function blocked(
  view: RockPaperScissorsView,
  them: SeatView,
  t: T
): string | null {
  const me = view.seats[view.yourSeat];
  if (them.status === "playing")
    return t("rock-paper-scissors.player.inMatch", { name: them.name });
  if (me?.status === "challenging" || view.outgoing)
    return t("rock-paper-scissors.player.oneAtATime");
  if (me?.status === "queued") return t("rock-paper-scissors.player.queued");
  return null;
}

/** The player whose seat was clicked, and the way to challenge them. */
export function PlayerCard({
  view,
  seat,
  busy,
  send,
  onClose,
  balance,
  t,
}: {
  view: RockPaperScissorsView;
  seat: number;
  busy: boolean;
  send: Send;
  onClose: () => void;
  /** The player's chips, which bound a table with no limit. */
  balance: number | null;
  t: T;
}) {
  const limits = offeredLimits(view.limits, balance);
  const [open, setOpen] = useState(false);
  const them = view.seats[seat];
  // A player waiting in the queue is offered their own stake first.
  const [stake, setStake] = useState(
    them?.stake != null &&
      them.stake >= limits.challengeMin &&
      them.stake <= limits.challengeMax
      ? them.stake
      : limits.challengeMin
  );
  const [hearts, setHearts] = useState(limits.heartsDefault);
  if (!them) return null;
  const why = blocked(view, them, t);
  const heartOptions = Array.from(
    { length: limits.heartsMax - limits.heartsMin + 1 },
    (_, i) => limits.heartsMin + i
  );

  return (
    <div className={glassCard} data-testid="rock-paper-scissors.player">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <AvatarShape avatar={them.avatar} size={48} />
          <div className="flex flex-col">
            <span className={`${lettering} text-xl normal-case`}>
              {them.ai ? t("rock-paper-scissors.ai.name") : them.name}
            </span>
            <span className="text-sm text-text-muted">
              {them.stake !== null
                ? t("rock-paper-scissors.seat.lookingAt", {
                    stake: amount(them.stake),
                  })
                : them.ai
                  ? t("rock-paper-scissors.status.resident")
                  : t(`rock-paper-scissors.status.${them.status}`)}
            </span>
          </div>
        </div>
        <button type="button" onClick={onClose} className={plateButton}>
          {t("rock-paper-scissors.close")}
        </button>
      </div>

      {!open ? (
        <>
          <button
            type="button"
            disabled={why !== null}
            onClick={() => setOpen(true)}
            className={`${goldButton} self-start`}
            data-testid="rock-paper-scissors.player.challenge"
          >
            {t("rock-paper-scissors.challenge.who", {
              name: them.ai ? t("rock-paper-scissors.ai.name") : them.name,
            })}
          </button>
          {why ? <p className="text-sm text-text-muted">{why}</p> : null}
        </>
      ) : (
        <div
          className="flex flex-col gap-3"
          data-testid="rock-paper-scissors.challenge"
        >
          <label className="flex flex-col gap-2">
            <span className="font-bold text-text">
              {t("rock-paper-scissors.challenge.stake", { stake })}
            </span>
            <input
              type="range"
              min={limits.challengeMin}
              max={limits.challengeMax}
              step={limits.challengeStep}
              value={stake}
              onChange={(e) => setStake(Number(e.target.value))}
              className="accent-(--game-gold)"
              data-testid="rock-paper-scissors.challenge.stake"
            />
          </label>
          <fieldset className="flex flex-wrap items-center gap-2">
            <legend className="mb-2 font-bold text-text">
              {t("rock-paper-scissors.challenge.hearts")}
            </legend>
            {heartOptions.map((h) => (
              <button
                key={h}
                type="button"
                aria-pressed={hearts === h}
                onClick={() => setHearts(h)}
                className={`${hearts === h ? goldButton : plateButton} min-w-11`}
              >
                {h}
              </button>
            ))}
          </fieldset>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || why !== null}
              onClick={() =>
                void send({
                  type: "challenge",
                  seat,
                  amount: stake,
                  spot: String(hearts),
                }).then(onClose)
              }
              className={goldButton}
              data-testid="rock-paper-scissors.challenge.send"
            >
              {t("rock-paper-scissors.challenge.send", { stake, hearts })}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className={plateButton}
            >
              {t("rock-paper-scissors.challenge.back")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** The viewer's own challenge while it waits for an answer. */
export function OutgoingChallenge({
  view,
  now,
  busy,
  send,
  t,
}: {
  view: RockPaperScissorsView;
  now: number;
  busy: boolean;
  send: Send;
  t: T;
}) {
  const out = view.outgoing;
  if (!out) return null;
  return (
    <div className={glassCard} data-testid="rock-paper-scissors.outgoing">
      <p>
        {t("rock-paper-scissors.challenge.outgoing", {
          name: out.name,
          stake: out.stake,
          hearts: out.hearts,
          seconds: secondsLeft(out.expiresAt, now),
        })}
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={() => void send({ type: "cancel" })}
        className={`${plateButton} self-start`}
        data-testid="rock-paper-scissors.cancel"
      >
        {t("rock-paper-scissors.challenge.cancel")}
      </button>
    </div>
  );
}

/** The prompt a challenged player gets, over the table, oldest challenge first. */
export function ChallengePrompt({
  view,
  now,
  busy,
  send,
  t,
}: {
  view: RockPaperScissorsView;
  now: number;
  busy: boolean;
  send: Send;
  t: T;
}) {
  const c = view.incoming[0];
  if (!c) return null;
  const me = view.seats[view.yourSeat];
  // A player waiting in the queue can accept: it takes them out of it.
  const canAccept = me?.status === "idle" || me?.status === "queued";
  const from = view.seats[c.seat];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-bg/70 p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="rps-challenge-title"
        className="relative isolate flex w-full max-w-md flex-col gap-4 rounded-2xl p-6 text-text"
        style={glass(true, 90)}
        data-testid="rock-paper-scissors.prompt"
      >
        <Bevel lit />
        <div className="flex items-center gap-3">
          {from ? <AvatarShape avatar={from.avatar} size={48} /> : null}
          <h2
            id="rps-challenge-title"
            className={`${lettering} text-xl normal-case`}
          >
            {t("rock-paper-scissors.prompt.title", { name: c.name })}
          </h2>
        </div>
        <p>
          {t("rock-paper-scissors.prompt.terms", {
            stake: c.stake,
            hearts: c.hearts,
          })}
        </p>
        <p className="text-sm text-text-muted">
          {t("rock-paper-scissors.prompt.expires", {
            seconds: secondsLeft(c.expiresAt, now),
          })}
          {view.incoming.length > 1
            ? ` · ${t("rock-paper-scissors.prompt.more", {
                count: view.incoming.length - 1,
              })}`
            : null}
        </p>
        {!canAccept ? (
          <p className="text-sm text-text-muted">
            {t("rock-paper-scissors.prompt.busy")}
          </p>
        ) : me?.status === "queued" ? (
          <p className="text-sm text-text-muted">
            {t("rock-paper-scissors.prompt.leavesQueue")}
          </p>
        ) : null}
        <div className="flex gap-2">
          <button
            type="button"
            autoFocus
            disabled={busy || !canAccept}
            onClick={() => void send({ type: "accept", seat: c.seat })}
            className={`${goldButton} flex-1`}
            data-testid={`rock-paper-scissors.accept.${c.seat}`}
          >
            {t("rock-paper-scissors.challenge.accept", { stake: c.stake })}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void send({ type: "decline", seat: c.seat })}
            className={plateButton}
            data-testid={`rock-paper-scissors.decline.${c.seat}`}
          >
            {t("rock-paper-scissors.challenge.decline")}
          </button>
        </div>
      </div>
    </div>
  );
}
