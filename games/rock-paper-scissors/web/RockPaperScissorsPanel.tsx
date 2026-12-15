"use client";
// Bato Bato Pick's panel (the rock-paper-scissors game): the design's night
// scene, balance and title plaque over three pages. First Roster Select, the
// tables to choose from (RosterSelect.tsx); once one is locked in and until
// the visitor is seated, the seat page: the table's seats and the guest
// sign-up. Then the
// game: Game History, the arena and Payouts, and what the table plays: the
// quick-match queues and the AI through the bet bar, the lobby's challenges
// through the players' cards. Gets everything from its host (PanelProps),
// draws the design's pictures by key and the rest in CSS with the skin's
// colours, and plays the game's sounds (sound.ts) unless they're turned off,
// and its background music (music.ts) unless it's muted.
// Locking in Roster Select's other tier asks the host to open that tier's
// table (PanelProps.openTable), where the player then goes straight on.
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { PanelProps } from "@game-demos/shared/panel";
import type { Profile } from "../rules/engine";
import { isTier, tableFor, tierOf, type Tier } from "../rules/tables";
import type { RockPaperScissorsView } from "../rules/view";
import {
  amount,
  Art,
  artUrls,
  balanceAmount,
  gold,
  lettering,
  paleGold,
  paleGoldOnScene,
  type ArtUrl,
} from "./art";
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
import { Bevel, glass, Glass, glassPlate, Plaque, Ribbon, Scene } from "./look";
import { RosterSelect, type RosterTable } from "./RosterSelect";
import { Seats } from "./Seats";
import { musicLevel, useMusic } from "./music";
import {
  MuteButton,
  Settings,
  useMovingBackground,
  useMusicVolume,
  useMuted,
  useSound,
} from "./Settings";
import { buttonCue, playCue, useGameSounds, type Cue } from "./sound";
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

/** Where a player chose to go from Roster Select, kept over the move there. */
const ARRIVAL_KEY = "rock-paper-scissors.arriving";

function markArrival(tableId: string): void {
  try {
    sessionStorage.setItem(ARRIVAL_KEY, tableId);
  } catch {
    // Storage off: they choose again there.
  }
}

/** The player chose this table from another; they go straight on. */
function arrivingAt(tableId: string): boolean {
  try {
    return sessionStorage.getItem(ARRIVAL_KEY) === tableId;
  } catch {
    return false;
  }
}

function forgetArrival(): void {
  try {
    sessionStorage.removeItem(ARRIVAL_KEY);
  } catch {
    // Storage off: nothing kept.
  }
}

export function RockPaperScissorsPanel({
  view,
  balance,
  act,
  error,
  serverNow,
  t,
  assets,
  openTable,
}: PanelProps<RockPaperScissorsView>) {
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [bet, setBet] = useState(
    view.kind === "ai" ? view.limits.wagerMin : (view.queue[0]?.stake ?? 0)
  );
  const [remembered, remember] = useRememberedProfile();
  const [moving, setMoving] = useMovingBackground();
  const [sound, setSound] = useSound();
  const [muted, setMuted] = useMuted();
  const [musicVolume, setMusicVolume] = useMusicVolume();
  const art = artUrls(assets);
  const game = view.yourGame;
  const playing = game?.phase === "in_round";
  const now = useNow(
    serverNow,
    playing || view.incoming.length > 0 || view.outgoing !== null
  );
  const seated = view.yourSeat !== -1;

  // Sounds: the match's as it moves on, and every button's on its click
  // (a tok, unless its data-sound asks for another).
  const play = (cue: Cue) => {
    if (sound && !muted) playCue(cue);
  };
  // The background music, at the player's volume, silent while muted.
  useMusic(assets, musicLevel(musicVolume, muted));
  useGameSounds(game, now, play);
  const onClickCapture = (e: { target: EventTarget }) => {
    const button =
      e.target instanceof Element ? e.target.closest("button") : null;
    if (button && !button.disabled) play(buttonCue(button.dataset.sound));
  };

  // Roster Select comes first, unless the visitor is already seated here or
  // has just chosen this table in it, at another.
  const tier = tierOf(view.id);
  const [entered, setEntered] = useState(() => arrivingAt(view.id));
  useEffect(() => forgetArrival(), []);
  const roster = !seated && !entered;
  // The tier selected on Roster Select, whose background shows while it's open.
  const [picked, setPicked] = useState<RosterTable["id"]>(tier);
  const shownTier: Tier = !roster ? tier : isTier(picked) ? picked : "forest";
  const enter = (chosen: Tier) => {
    if (chosen === tier || !openTable) {
      setEntered(true);
      return;
    }
    const next = tableFor(chosen, view.kind);
    markArrival(next);
    openTable(next);
  };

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
    <div className="contents" onClickCapture={onClickCapture}>
      <Scene
        art={art}
        tier={shownTier}
        moving={moving}
        testId="rock-paper-scissors.panel"
      >
        <div className="mx-auto flex w-full max-w-[96rem] flex-col gap-4 p-3 sm:p-5">
          <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 lg:grid-cols-[1fr_2.3fr_1fr]">
            {balance !== null ? (
              // Sized by its column, so the longest balance, 999,999,999.00,
              // fits whole at any width: full size in a column of 315px or
              // more, and below that the coins, lettering and spacing shrink
              // together.
              <div className="@container">
                <Glass className="flex w-fit max-w-full items-center gap-[min(3.8cqw,0.75rem)] px-[min(5.1cqw,1rem)] py-[min(3.8cqw,0.75rem)]">
                  <Art
                    url={art("coins")}
                    className="h-[min(20.3cqw,4rem)] w-auto shrink-0 drop-shadow-[0_3px_4px_var(--game-ink)]"
                  />
                  <div className="flex flex-col leading-tight">
                    <span
                      className={`${paleGold} text-[length:clamp(0.625rem,4.4cqw,0.875rem)]`}
                    >
                      {t("rock-paper-scissors.balance.label")}
                    </span>
                    <span
                      className="font-display text-[length:min(7.6cqw,1.5rem)] font-bold whitespace-nowrap text-text [text-shadow:0_2px_2px_var(--game-ink)]"
                      data-testid="rock-paper-scissors.balance"
                    >
                      {t("rock-paper-scissors.balance", {
                        amount: balanceAmount(balance),
                      })}
                    </span>
                  </div>
                </Glass>
              </div>
            ) : (
              <span />
            )}
            <div className="order-first col-span-2 flex flex-col items-center lg:order-none lg:col-span-1">
              <Plaque
                art={art}
                className="@container flex w-full max-w-[54rem] flex-wrap items-center justify-center gap-x-3 gap-y-1 px-[5%] pt-4 pb-9 sm:pt-5"
              >
                <h1
                  className={`${gold} text-center text-[length:clamp(1.3rem,5.6cqw,3.4rem)] leading-none tracking-wide uppercase`}
                  data-testid="rock-paper-scissors.brand"
                >
                  {t("rock-paper-scissors.brand")}
                </h1>
                <span
                  aria-hidden="true"
                  className={`${gold} hidden text-[length:3.4cqw] leading-none @min-[34rem]:inline`}
                >
                  {"•"}
                </span>
                <p
                  className={`${gold} max-w-[14.5em] text-center text-[length:clamp(0.7rem,2.9cqw,1.7rem)] leading-tight tracking-wide uppercase`}
                >
                  {t(
                    roster
                      ? "rock-paper-scissors.roster.title"
                      : "rock-paper-scissors.brand.cast"
                  )}
                </p>
              </Plaque>
              {/* gold lettering paints its own background: never on the ribbon itself */}
              <Ribbon glass className="-mt-7 h-9 gap-2 px-10 sm:h-11 sm:gap-3">
                <span
                  aria-hidden="true"
                  className="text-xs text-(color:--game-gold) sm:text-sm"
                >
                  {"✦"}
                </span>
                <span
                  className={`${gold} tracking-[0.08em] whitespace-nowrap uppercase sm:text-lg xl:text-xl ${roster ? "text-[0.7rem]" : "text-sm"}`}
                >
                  {t(
                    roster
                      ? "rock-paper-scissors.roster.tagline"
                      : "rock-paper-scissors.brand.tagline"
                  )}
                </span>
                <span
                  aria-hidden="true"
                  className="text-xs text-(color:--game-gold) sm:text-sm"
                >
                  {"✦"}
                </span>
              </Ribbon>
            </div>
            <div className="flex flex-col items-end gap-2 pt-1">
              {roster ? null : (
                <span
                  className={`${paleGoldOnScene} text-right text-sm sm:text-base`}
                >
                  {t(`rock-paper-scissors.table.${view.kind}`)}
                </span>
              )}
              <div className="flex items-start gap-2">
                <MuteButton muted={muted} onMuted={setMuted} t={t} />
                <Settings
                  moving={moving}
                  onMoving={setMoving}
                  sound={sound}
                  onSound={(on) => {
                    setSound(on);
                    if (on && !muted) playCue("click");
                  }}
                  music={musicVolume}
                  onMusic={setMusicVolume}
                  t={t}
                />
              </div>
              {!seated && entered ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelected(null);
                    setEntered(false);
                  }}
                  className={glassPlate}
                  style={glass(false, 74)}
                  data-testid="rock-paper-scissors.roster.back"
                >
                  <Bevel />
                  {t("rock-paper-scissors.roster.back")}
                </button>
              ) : null}
              {seated && !playing ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void send({ type: "leave" })}
                  className={glassPlate}
                  style={glass(false, 74)}
                  data-testid="rock-paper-scissors.leave"
                >
                  <Bevel />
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
                  tier={tier}
                  balance={balance}
                  t={t}
                />
              ) : null}

              {playing || view.kind === "ai" ? null : (
                <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
                  <Glass className="p-3">
                    <Seats
                      seats={view.seats}
                      yourSeat={view.yourSeat}
                      selected={selected}
                      onEmpty={null}
                      onPlayer={setSelected}
                      incomingFrom={view.incoming.map((c) => c.seat)}
                      t={t}
                    />
                  </Glass>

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
                      balance={balance}
                      t={t}
                    />
                  ) : null}
                </div>
              )}
            </>
          ) : roster ? (
            <RosterSelect
              current={tier}
              canTravel={openTable !== undefined}
              selected={picked}
              onSelect={setPicked}
              onEnter={enter}
              art={art}
              t={t}
            />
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
            <Glass className="flex flex-col gap-1 self-center px-5 py-3 text-sm">
              <h2 className={`${gold} tracking-wide uppercase`}>
                {t("rock-paper-scissors.others")}
              </h2>
              <ul
                className="text-text [text-shadow:0_1px_2px_var(--game-ink)]"
                data-testid="rock-paper-scissors.others"
              >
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
            </Glass>
          ) : null}

          {error ? (
            <p
              role="alert"
              className="self-center rounded-full px-5 py-2 font-bold text-danger"
              style={glass(false, 88)}
              data-testid="rock-paper-scissors.error"
            >
              {error}
            </p>
          ) : null}
        </div>

        {seated && !playing ? (
          <ChallengePrompt
            view={view}
            now={now}
            busy={busy}
            send={send}
            t={t}
          />
        ) : null}
      </Scene>
    </div>
  );
}

/**
 * The page a visitor sees before the game: the table's seats (the AI's
 * table has one), the guest sign-up for the seat they pick, and the payouts
 * and who beats whom beside them. The game opens once they're seated.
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
      <Glass as="section" ornate className="flex flex-col gap-4 p-4 sm:p-7">
        <div className="flex flex-col items-center gap-3 text-center">
          <Ribbon
            className={`min-h-12 w-[min(100%,26rem)] ${lettering} text-lg sm:text-2xl`}
          >
            <h2>{t("rock-paper-scissors.seatPage.title")}</h2>
          </Ribbon>
          <p className="max-w-xl text-lg font-bold text-text [text-shadow:0_1px_2px_var(--game-ink)]">
            {t(`rock-paper-scissors.seatPage.${view.kind}`)}
          </p>
          <p className={`${paleGold} text-sm`}>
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
          <p className="text-center font-bold text-text-muted [text-shadow:0_1px_2px_var(--game-ink)]">
            {t(
              ai
                ? "rock-paper-scissors.aiTaken"
                : "rock-paper-scissors.sitFirst"
            )}
          </p>
        )}
      </Glass>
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
