"use client";
// Elements Duel's panel (the rock-paper-scissors game): the design's scene,
// balance and logo over two pages. Before a visitor is seated, the seat
// page: the table's seats and the guest sign-up. Then the game: Game
// History, the arena and Payouts, and what the table plays: the quick-match
// queues and the AI through the bet bar, the lobby's challenges through the
// players' cards. Gets everything from its host (PanelProps), draws the
// design's pictures by key and the rest in CSS with the skin's colours.
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { PanelProps } from "@game-demos/shared/panel";
import type { Profile } from "../rules/engine";
import type { RockPaperScissorsView } from "../rules/view";
import { amount, Art, artUrls, gold, lettering, type ArtUrl } from "./art";
import { Arena } from "./Battle";
import { BetBar } from "./BetBar";
import { HistoryBoard, PayoutsBoard } from "./Boards";
import {
  ChallengePrompt,
  OutgoingChallenge,
  PlayerCard,
  type Send,
} from "./Challenges";
import { GuestSignUp } from "./GuestSignUp";
import { panel, Ribbon, Scene } from "./look";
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

const quiet =
  "min-h-11 rounded-full border-2 border-border bg-surface px-4 font-bold disabled:opacity-60";

/** What the arena's ribbon says before a match: the next thing to do. */
function hintFor(view: RockPaperScissorsView, t: T): string {
  if (view.kind === "ai") return t("rock-paper-scissors.hint.ai");
  if (view.kind === "quick") {
    const mine = view.queue.find((q) => q.you);
    return mine
      ? t("rock-paper-scissors.queue.waiting", { stake: amount(mine.stake) })
      : t("rock-paper-scissors.hint.quick");
  }
  return t("rock-paper-scissors.challenge.hint");
}

export function RockPaperScissorsPanel({
  view,
  balance,
  act,
  error,
  serverNow,
  t,
  assets,
}: PanelProps<RockPaperScissorsView>) {
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [bet, setBet] = useState(
    view.kind === "ai" ? view.limits.wagerMin : (view.queue[0]?.stake ?? 0)
  );
  const [remembered, remember] = useRememberedProfile();
  const art = artUrls(assets);
  const game = view.yourGame;
  const playing = game?.phase === "in_round";
  const now = useNow(
    serverNow,
    playing || view.incoming.length > 0 || view.outgoing !== null
  );
  const seated = view.yourSeat !== -1;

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
    <Scene art={art} testId="rock-paper-scissors.panel">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 p-3 sm:p-5">
        <header className="grid grid-cols-2 items-center gap-3 lg:grid-cols-[1fr_2.3fr_1fr]">
          {balance !== null ? (
            <div
              className="flex w-full max-w-72 items-center gap-3 rounded-full px-5 py-2 sm:py-3"
              style={panel()}
            >
              <Art url={art("coin")} className="h-10 w-auto sm:h-14" />
              <div className="flex flex-col leading-tight">
                <span className={`${gold} text-xs uppercase sm:text-sm`}>
                  {t("rock-paper-scissors.balance.label")}
                </span>
                <span
                  className="font-display text-base font-black whitespace-nowrap text-text sm:text-2xl"
                  data-testid="rock-paper-scissors.balance"
                >
                  {t("rock-paper-scissors.balance", {
                    amount: amount(balance),
                  })}
                </span>
              </div>
            </div>
          ) : (
            <span />
          )}
          <h1
            className="order-first col-span-2 flex justify-center lg:order-none lg:col-span-1"
            data-testid="rock-paper-scissors.brand"
          >
            <Art
              url={art("logo")}
              alt={t("rock-paper-scissors.brand")}
              className="w-full max-w-xl font-display text-4xl font-black drop-shadow-[0_6px_10px_var(--game-ink)]"
            />
          </h1>
          <div className="flex flex-col items-end gap-2">
            <span className={`${gold} text-sm uppercase sm:text-base`}>
              {t(`rock-paper-scissors.table.${view.kind}`)}
            </span>
            {seated && !playing ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void send({ type: "leave" })}
                className={quiet}
                data-testid="rock-paper-scissors.leave"
              >
                {t("rock-paper-scissors.leave")}
              </button>
            ) : null}
          </div>
        </header>

        {seated ? (
          <>
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1fr_2.3fr_1fr]">
              <div className="order-2 lg:order-none">
                <HistoryBoard game={game} art={art} t={t} />
              </div>

              <div className="order-1 flex flex-col gap-4 lg:order-none">
                <Arena
                  game={game}
                  opponent={
                    view.kind === "ai"
                      ? t("rock-paper-scissors.ai.name")
                      : t("rock-paper-scissors.opponent")
                  }
                  hint={hintFor(view, t)}
                  now={now}
                  busy={busy}
                  onPick={(c) => void send({ type: "pick", spot: c })}
                  art={art}
                  t={t}
                />
              </div>

              <div className="order-3 lg:order-none">
                <PayoutsBoard view={view} art={art} t={t} />
              </div>
            </div>

            {view.kind !== "lobby" ? (
              <BetBar
                view={view}
                value={bet}
                onValue={setBet}
                busy={busy}
                send={send}
                art={art}
                t={t}
              />
            ) : null}

            {playing || view.kind === "ai" ? null : (
              <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
                <div className="rounded-3xl p-3" style={panel()}>
                  <Seats
                    seats={view.seats}
                    yourSeat={view.yourSeat}
                    selected={selected}
                    onEmpty={null}
                    onPlayer={setSelected}
                    incomingFrom={view.incoming.map((c) => c.seat)}
                    t={t}
                  />
                </div>

                <OutgoingChallenge
                  view={view}
                  now={now}
                  busy={busy}
                  send={send}
                  t={t}
                />

                {selected !== null &&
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
              </div>
            )}
          </>
        ) : (
          <SeatPage
            view={view}
            selected={selected}
            onSelect={setSelected}
            remembered={remembered}
            busy={busy}
            onSignUp={(seat, p) => void signUp(seat, p)}
            art={art}
            t={t}
          />
        )}

        {view.others.length > 0 ? (
          <div
            className="flex flex-col gap-1 self-center rounded-2xl px-4 py-2 text-sm"
            style={panel()}
          >
            <h2 className={`${gold} uppercase`}>
              {t("rock-paper-scissors.others")}
            </h2>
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
            className="self-center rounded-full bg-surface px-4 py-2 font-bold text-danger"
            data-testid="rock-paper-scissors.error"
          >
            {error}
          </p>
        ) : null}
      </div>

      {seated && !playing ? (
        <ChallengePrompt view={view} now={now} busy={busy} send={send} t={t} />
      ) : null}
    </Scene>
  );
}

/**
 * The page a visitor sees before the game: the table's seats (the AI's
 * table has one), the guest sign-up for the seat they pick, and the payouts
 * and the element cycle beside them. The game opens once they're seated.
 */
function SeatPage({
  view,
  selected,
  onSelect,
  remembered,
  busy,
  onSignUp,
  art,
  t,
}: {
  view: RockPaperScissorsView;
  selected: number | null;
  onSelect: (seat: number | null) => void;
  remembered: Profile | null;
  busy: boolean;
  onSignUp: (seat: number, profile: Profile) => void;
  art: ArtUrl;
  t: T;
}) {
  const ai = view.kind === "ai";
  const seat = ai ? 0 : selected;
  const open = seat !== null && view.seats[seat] === null;
  const free = view.seats.filter((s) => s === null).length;
  return (
    <div
      className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[2.3fr_1fr]"
      data-testid="rock-paper-scissors.seatPage"
    >
      <section
        className="flex flex-col gap-4 rounded-3xl p-4 sm:p-6"
        style={panel()}
      >
        <div className="flex flex-col items-center gap-2 text-center">
          <Ribbon
            className={`min-h-12 w-[min(100%,26rem)] ${lettering} text-lg sm:text-2xl`}
          >
            <h2>{t("rock-paper-scissors.seatPage.title")}</h2>
          </Ribbon>
          <p className="max-w-xl font-bold text-text">
            {t(`rock-paper-scissors.seatPage.${view.kind}`)}
          </p>
          <p className={`${gold} text-sm uppercase`}>
            {t("rock-paper-scissors.seatPage.free", {
              free,
              seats: view.seats.length,
            })}
          </p>
        </div>

        {ai ? null : (
          <Seats
            seats={view.seats}
            yourSeat={-1}
            selected={selected}
            onEmpty={onSelect}
            onPlayer={null}
            incomingFrom={[]}
            t={t}
          />
        )}

        {open ? (
          <BroughtIntoView key={seat} skip={ai}>
            <GuestSignUp
              seat={seat}
              remembered={remembered}
              busy={busy}
              onSignUp={(p) => onSignUp(seat, p)}
              onClose={() => onSelect(null)}
              t={t}
            />
          </BroughtIntoView>
        ) : (
          <p className="text-center font-bold text-text-muted">
            {t(
              ai
                ? "rock-paper-scissors.aiTaken"
                : "rock-paper-scissors.sitFirst"
            )}
          </p>
        )}
      </section>
      <PayoutsBoard view={view} art={art} t={t} />
    </div>
  );
}

/** Scrolls its content into view once, when it opens: on a small screen
 * the sign-up opens below the seats. */
function BroughtIntoView({
  skip,
  children,
}: {
  skip: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!skip)
      ref.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [skip]);
  return <div ref={ref}>{children}</div>;
}
