"use client";
// rock-paper-scissors's panel: the table's seats (take one through the guest
// sign-up), then what the table plays: the quick-match queues, the lobby's
// challenges, or the AI; and the player's match once it starts. Gets
// everything from its host (PanelProps) and styles itself with tokens and the
// game's colours only, so skins restyle it.
import { useEffect, useState } from "react";
import type { PanelProps } from "@game-demos/shared/panel";
import type { Profile } from "../rules/engine";
import type { RockPaperScissorsView } from "../rules/view";
import { Battle } from "./Battle";
import {
  ChallengePrompt,
  OutgoingChallenge,
  PlayerCard,
  type Send,
} from "./Challenges";
import { GuestSignUp } from "./GuestSignUp";
import { Seats } from "./Seats";
import type { T } from "./shapes";

const PROFILE_KEY = "rock-paper-scissors.profile";

function readProfile(): Profile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(PROFILE_KEY);
    return raw ? (JSON.parse(raw) as Profile) : null;
  } catch {
    // Storage off or malformed: sign up afresh.
    return null;
  }
}

/**
 * The profile this tab last signed up with, so the next seat is quicker.
 * Only the sign-up uses it, which opens on a click, so the first render is
 * the same on the server and in the page.
 */
function useRememberedProfile(): [Profile | null, (p: Profile) => void] {
  const [profile, setProfile] = useState<Profile | null>(readProfile);
  const remember = (p: Profile) => {
    setProfile(p);
    try {
      sessionStorage.setItem(PROFILE_KEY, JSON.stringify(p));
    } catch {
      // Storage off: remembered for this page only.
    }
  };
  return [profile, remember];
}

/** Re-renders every quarter second while a countdown is showing. */
function useNow(serverNow: () => number, running: boolean): number {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(serverNow()), 250);
    return () => clearInterval(timer);
  }, [running, serverNow]);
  return running ? now : serverNow();
}

const button =
  "min-h-11 rounded-sm bg-accent px-4 text-accent-text disabled:opacity-60";
const quiet =
  "min-h-11 rounded-sm border border-border px-4 disabled:opacity-60";
const card =
  "flex flex-col gap-3 rounded-md border border-border bg-surface p-4";

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  testId,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (n: number) => void;
  testId: string;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-text-muted">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="accent-(--skin-accent)"
        data-testid={testId}
      />
    </label>
  );
}

export function RockPaperScissorsPanel({
  view,
  balance,
  act,
  error,
  serverNow,
  t,
}: PanelProps<RockPaperScissorsView>) {
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [wager, setWager] = useState(view.limits.wagerMin);
  const [remembered, remember] = useRememberedProfile();
  const game = view.yourGame;
  const playing = game?.phase === "in_round";
  const now = useNow(
    serverNow,
    playing || view.incoming.length > 0 || view.outgoing !== null
  );
  const seated = view.yourSeat !== -1;
  const me = seated ? view.seats[view.yourSeat] : null;
  const idle = me?.status === "idle";

  const send: Send = async (action) => {
    setBusy(true);
    try {
      await act(action);
    } finally {
      setBusy(false);
    }
  };

  const signUp = async (seat: number, profile: Profile) => {
    remember(profile);
    await send({
      type: "sit",
      seat,
      spot: `${profile.avatar}:${profile.name}`,
    });
    setSelected(null);
  };

  return (
    <section
      className="mx-auto flex w-full max-w-4xl flex-col gap-5 p-4 font-body text-text"
      data-testid="rock-paper-scissors.panel"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-4">
        <h1
          className="font-display text-3xl"
          data-testid="rock-paper-scissors.brand"
        >
          {t("rock-paper-scissors.brand")}
        </h1>
        {balance !== null ? (
          <p data-testid="rock-paper-scissors.balance">
            {t("rock-paper-scissors.balance", { amount: balance })}
          </p>
        ) : null}
        <p className="text-text-muted">
          {t(`rock-paper-scissors.table.${view.kind}`)}
        </p>
      </header>

      {game ? (
        <Battle
          game={game}
          now={now}
          busy={busy}
          onPick={(c) => void send({ type: "pick", spot: c })}
          t={t}
        />
      ) : null}

      {playing ? null : (
        <>
          {view.kind === "ai" ? null : (
            <Seats
              seats={view.seats}
              yourSeat={view.yourSeat}
              selected={selected}
              onEmpty={seated ? null : setSelected}
              onPlayer={seated ? setSelected : null}
              incomingFrom={view.incoming.map((c) => c.seat)}
              t={t}
            />
          )}

          {!seated ? (
            <TakeASeat
              view={view}
              selected={selected}
              remembered={remembered}
              busy={busy}
              onSignUp={(seat, p) => void signUp(seat, p)}
              onClose={() => setSelected(null)}
              t={t}
            />
          ) : null}

          {seated && view.kind === "quick" ? (
            <QuickMatch view={view} idle={idle} busy={busy} send={send} t={t} />
          ) : null}

          {seated && view.kind === "lobby" ? (
            <OutgoingChallenge
              view={view}
              now={now}
              busy={busy}
              send={send}
              t={t}
            />
          ) : null}

          {seated &&
          selected !== null &&
          selected !== view.yourSeat &&
          view.seats[selected] ? (
            <PlayerCard
              key={view.seats[selected]!.playerId}
              view={view}
              seat={selected}
              busy={busy}
              send={send}
              onClose={() => setSelected(null)}
              t={t}
            />
          ) : null}

          {seated &&
          view.kind === "lobby" &&
          idle &&
          !view.outgoing &&
          view.incoming.length === 0 &&
          selected === null ? (
            <p className="text-text-muted">
              {t("rock-paper-scissors.challenge.hint")}
            </p>
          ) : null}

          {seated && view.kind === "ai" ? (
            <div className={card}>
              <Slider
                label={t("rock-paper-scissors.wager")}
                value={wager}
                min={view.limits.wagerMin}
                max={view.limits.wagerMax}
                step={view.limits.wagerStep}
                onChange={setWager}
                testId="rock-paper-scissors.wager"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void send({ type: "play", amount: wager })}
                className={button}
                data-testid="rock-paper-scissors.play"
              >
                {t("rock-paper-scissors.play", { amount: wager })}
              </button>
            </div>
          ) : null}

          {seated ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void send({ type: "leave" })}
              className={`${quiet} self-start`}
              data-testid="rock-paper-scissors.leave"
            >
              {t("rock-paper-scissors.leave")}
            </button>
          ) : null}
        </>
      )}

      {view.others.length > 0 ? (
        <div className="flex flex-col gap-1 text-sm text-text-muted">
          <h2>{t("rock-paper-scissors.others")}</h2>
          <ul data-testid="rock-paper-scissors.others">
            {view.others.map((m) => (
              <li key={m.no}>
                {t("rock-paper-scissors.others.match", {
                  a: m.names[0],
                  b: m.names[1],
                  ha: m.hearts[0],
                  hb: m.hearts[1],
                })}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="text-danger"
          data-testid="rock-paper-scissors.error"
        >
          {error}
        </p>
      ) : null}

      {seated && !playing ? (
        <ChallengePrompt view={view} now={now} busy={busy} send={send} t={t} />
      ) : null}
    </section>
  );
}

/** Not seated yet: the sign-up for the chosen seat, or how to choose one. */
function TakeASeat({
  view,
  selected,
  remembered,
  busy,
  onSignUp,
  onClose,
  t,
}: {
  view: RockPaperScissorsView;
  selected: number | null;
  remembered: Profile | null;
  busy: boolean;
  onSignUp: (seat: number, profile: Profile) => void;
  onClose: () => void;
  t: T;
}) {
  // The AI table has one seat: its sign-up is always open while it's free.
  const seat = view.kind === "ai" ? 0 : selected;
  if (view.kind === "ai" && view.seats[0] !== null)
    return (
      <p className="text-text-muted">{t("rock-paper-scissors.aiTaken")}</p>
    );
  if (seat === null || view.seats[seat] !== null)
    return (
      <p className="text-text-muted">{t("rock-paper-scissors.sitFirst")}</p>
    );
  return (
    <GuestSignUp
      key={seat}
      seat={seat}
      remembered={remembered}
      busy={busy}
      onSignUp={(p) => onSignUp(seat, p)}
      onClose={onClose}
      t={t}
    />
  );
}

function QuickMatch({
  view,
  idle,
  busy,
  send,
  t,
}: {
  view: RockPaperScissorsView;
  idle: boolean;
  busy: boolean;
  send: Send;
  t: T;
}) {
  const mine = view.queue.find((q) => q.you);
  return (
    <div className={card} data-testid="rock-paper-scissors.queue">
      <h2 className="font-display text-xl">
        {t("rock-paper-scissors.queue.title")}
      </h2>
      {mine ? (
        <div className="flex flex-wrap items-center gap-3">
          <p>{t("rock-paper-scissors.queue.waiting", { stake: mine.stake })}</p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void send({ type: "unqueue" })}
            className={quiet}
            data-testid="rock-paper-scissors.unqueue"
          >
            {t("rock-paper-scissors.queue.leave")}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {view.queue.map((q) => (
            <button
              key={q.stake}
              type="button"
              disabled={busy || !idle}
              onClick={() => void send({ type: "queue", amount: q.stake })}
              className={button}
              data-testid={`rock-paper-scissors.queue.${q.stake}`}
            >
              {t("rock-paper-scissors.queue.join", {
                stake: q.stake,
                waiting: q.waiting,
              })}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
