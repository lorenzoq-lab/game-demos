"use client";
// live-roulette's panel: the filmed dealer with chips on her table (or the
// flat board), the controls, recent results and each round's result. Ported
// from roulette-demo's RouletteScreen.tsx onto the panel contract: the server
// holds the chips and draws the pocket; the panel plays the dealer and the
// wheel close-up, tells the server when the ball has landed (settle), and
// keeps what is shown (betting, spinning, the result) to itself, so a poll
// arriving mid-clip changes nothing on screen.
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ButtonHTMLAttributes,
  type ReactNode,
  type RefObject,
} from "react";
import type { PanelAssets, PanelProps } from "@casino/sdk-additions/panel";
import type { ActionRequest } from "@casino/sdk";
import { wheelKey } from "../assets/keys";
import type { Spin } from "../rules/engine";
import type { RouletteView } from "../rules/view";
import { pocketColor, totalStake, type BetSpot } from "../rules/wheel";
import { BettingBoard, BOARD_ASPECT, type Review } from "./BettingBoard";
import { ChipButton } from "./Chip";
import { Icon, type IconName } from "./Icon";
import {
  betCaption,
  describeResult,
  fadeTo,
  formatChips,
  slot,
  SvgDefs,
} from "./paint";
import { loadDealerLibrary, type DealerLibrary } from "./stage/dealerLibrary";
import { RouletteStage, type RouletteStageHandle } from "./stage/RouletteStage";
import { placeTable } from "./stage/tablePlacement";
import { TableLayer } from "./TableLayer";

type T = PanelProps["t"];

/** betting: chips go down. spinning: no more bets. result: the round is shown. */
type Phase = "betting" | "spinning" | "result";

/** A paid round as the panel shows it. */
type Round = Review & { returned: number };

const NOTICE_MS = 2200;
/** Without the dealer's video, the wheel "spins" this long. */
const NO_DEALER_SPIN_MS = 2500;
/** Without a table-clear clip, the result stays up this long. */
const RESULT_HOLD_MS = 3000;
/** How far down the controls reach, so the board opens below them. */
const CONSOLE_BOTTOM = "20rem";
const VIEW_KEY = "live-roulette.view";
const MUTED_KEY = "live-roulette.muted";

/** Where chips go: the filmed table ("live table") or the flat board. */
type ChipView = "table" | "board";

const sleep = (ms: number) =>
  new Promise<void>((done) => window.setTimeout(done, ms));

const goldButton =
  "border border-(color:--game-gold-bright)/50 bg-linear-to-b from-(color:--game-gold-bright) via-(color:--game-gold) to-(color:--game-gold-deep) font-display font-bold tracking-[0.2em] text-(color:--game-ink) shadow-lg hover:brightness-110 disabled:grayscale-[0.6]";
const goldOutlineButton =
  "border border-(color:--game-gold)/40 bg-(color:--game-ink)/60 font-display tracking-[0.15em] text-(color:--game-gold-bright) hover:border-(color:--game-gold) hover:bg-(color:--game-ink)/80";
const buttonBase =
  "inline-flex min-h-9 items-center justify-center gap-2 rounded-md px-3 text-xs uppercase transition disabled:pointer-events-none disabled:opacity-50";

function Button({
  icon,
  primary,
  pressed,
  className = "",
  children,
  ...rest
}: {
  icon?: IconName;
  primary?: boolean;
  pressed?: boolean;
  className?: string;
  children?: ReactNode;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className">) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={`${buttonBase} ${primary || pressed ? goldButton : goldOutlineButton} ${
        children ? "" : "size-9 px-0"
      } ${className}`}
      {...rest}
    >
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

export function LiveRoulettePanel({
  view,
  balance,
  act,
  error,
  t,
  assets,
}: PanelProps<RouletteView>) {
  const seated = view.yourSeat !== -1;
  const dealer = useDealerLibrary(assets);
  const library = dealer.library;
  const placement = useMemo(
    () =>
      library
        ? placeTable(library.playingArea, library.width, library.height)
        : null,
    [library]
  );
  const stage = useRef<RouletteStageHandle>(null);
  const root = useRef<HTMLElement>(null);
  const [muted, setMuted] = useStoredChoice(MUTED_KEY, ["off", "on"], "off");
  const [chipView, setChipView] = useStoredChoice<ChipView>(
    VIEW_KEY,
    ["table", "board"],
    "table"
  );
  const [boardWanted, setBoardWanted] = useState(false);
  const [tableHover, setTableHover] = useState<BetSpot | null>(null);
  const [notice, flash] = useNotice();
  const round = useRound(view, act, stage);
  const [chip, setChip] = useState<number>(view.chipValues[1] ?? 25);

  const live = placement !== null && seated;
  const onTable = live && chipView === "table";
  const betting = round.phase === "betting";
  const boardOpen = betting && seated && (!onTable || boardWanted);
  const staked = totalStake(view.bets);
  const shownBets =
    round.phase === "spinning" ? (view.spin?.bets ?? view.bets) : view.bets;
  const review =
    round.review && round.phase !== "spinning" && staked === 0
      ? round.review
      : null;

  const toggleBoard = useCallback(() => setBoardWanted((open) => !open), []);

  const send = (action: ActionRequest) => void act(action);
  const place = (spot: BetSpot) => {
    if (!betting) return;
    if (staked + chip > view.maxStake) {
      flash(t("live-roulette.notice.max", { max: formatChips(view.maxStake) }));
    } else if (balance !== null && chip > balance) {
      flash(t("live-roulette.notice.funds", { chip }));
    } else {
      send({ type: "bet", spot: spot.id, amount: chip });
    }
  };
  const remove = (spot: BetSpot) => {
    if (betting && view.bets[spot.id]) send({ type: "unbet", spot: spot.id });
  };
  const canRebet =
    betting &&
    staked === 0 &&
    view.last !== null &&
    (balance === null || totalStake(view.last.bets) <= balance);
  const actions = {
    undo: () => betting && view.placed > 0 && send({ type: "undo" }),
    clear: () => betting && staked > 0 && send({ type: "clear" }),
    rebet: () => canRebet && send({ type: "rebet" }),
    spin: () => betting && staked > 0 && round.spin(),
    betAgain: round.betAgain,
    selectChip: setChip,
  };
  useKeyboardShortcuts(
    root,
    seated ? round.phase : null,
    actions,
    view.chipValues,
    onTable ? toggleBoard : null
  );

  const tableHint =
    onTable && betting && !boardOpen
      ? (notice ??
        betCaption(
          t,
          tableHover,
          tableHover ? (view.bets[tableHover.id] ?? 0) : 0
        ))
      : null;

  const music = ["music-1", "music-2"]
    .map((cue) => assets.sound(cue))
    .filter((url): url is string => url !== null);
  const wheelUrl = useCallback(
    (n: number) => assets.url(wheelKey(n)),
    [assets]
  );

  return (
    <section
      ref={root}
      className="relative mx-auto aspect-video w-full max-w-6xl overflow-hidden rounded-lg bg-(color:--game-ink) font-body text-(color:--game-ivory)"
      style={{ containerType: "size" }}
      data-testid="live-roulette.panel"
    >
      <SvgDefs />
      {live ? (
        <RouletteStage
          ref={stage}
          library={library!}
          placement={placement}
          muted={muted === "on"}
          music={music}
          wheelUrl={wheelUrl}
          label={t("live-roulette.dealer")}
          table={
            onTable ? (
              <TableLayer
                placement={placement}
                bets={shownBets}
                review={review}
                disabled={!betting || boardOpen}
                t={t}
                onPlace={place}
                onRemove={remove}
                onHover={setTableHover}
              />
            ) : undefined
          }
        />
      ) : (
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background: `radial-gradient(ellipse at 50% 35%, ${slot("felt-light")}, ${slot("felt-deep")} 70%, ${slot("ink")})`,
          }}
        />
      )}

      {/* Fades the filmed table under the board, so it doesn't compete. */}
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-x-0 bottom-0 h-3/5 transition-opacity duration-500 ${
          boardOpen && live ? "" : "opacity-0"
        }`}
        style={{
          background: `linear-gradient(to top, ${slot("ink")}, ${fadeTo("ink", 0.7)}, transparent)`,
        }}
      />

      {!seated ? (
        <SeatGate
          view={view}
          error={error}
          t={t}
          onSit={(seat) => send({ type: "sit", seat })}
        />
      ) : (
        <>
          {round.phase === "result" && round.review && (
            <ResultBanner
              round={round.review}
              t={t}
              onBetAgain={round.betAgain}
            />
          )}

          <div
            aria-hidden={!boardOpen}
            className={`absolute inset-x-0 bottom-3 mx-auto rounded-2xl border border-(color:--game-gold)/45 bg-(color:--game-ink)/80 p-2.5 shadow-2xl backdrop-blur-md transition-[translate,opacity] duration-500 ease-out ${
              boardOpen
                ? ""
                : "pointer-events-none translate-y-[calc(100%+1.5rem)] opacity-0"
            }`}
            style={{
              width: `min(calc(100cqw - 2rem), 62rem, calc((100cqh - ${CONSOLE_BOTTOM} - 3.5rem) * ${BOARD_ASPECT}))`,
            }}
          >
            <BettingBoard
              bets={view.bets}
              review={review}
              disabled={!boardOpen}
              message={notice}
              t={t}
              onPlace={place}
              onRemove={remove}
            />
          </div>

          <TopControls
            t={t}
            live={live}
            onTable={onTable}
            muted={muted === "on"}
            onView={() => {
              setChipView(onTable ? "board" : "table");
              setBoardWanted(false);
            }}
            onMuted={() => setMuted(muted === "on" ? "off" : "on")}
            dealerProblem={dealer.error ? t("live-roulette.noDealer") : null}
          />

          <History results={view.history} t={t} />

          <Console
            view={view}
            phase={round.phase}
            review={round.review}
            chip={chip}
            balance={balance}
            canRebet={canRebet}
            board={onTable ? { open: boardWanted, toggle: toggleBoard } : null}
            error={error}
            t={t}
            actions={actions}
            onLeave={() => send({ type: "leave" })}
          />

          {tableHint && (
            <div
              aria-live="polite"
              className={`pointer-events-none absolute inset-x-0 bottom-4 text-center font-display text-xs tracking-[0.2em] whitespace-nowrap uppercase ${
                notice !== null
                  ? "text-danger"
                  : "text-(color:--game-gold-bright)"
              }`}
              style={{
                textShadow: `0 1px 3px ${slot("shade")}, 0 0 12px ${fadeTo("shade", 0.8)}`,
              }}
            >
              {tableHint}
            </div>
          )}
        </>
      )}
      {!library && !dealer.error && seated && (
        <p
          role="status"
          className="absolute top-4 left-1/2 -translate-x-1/2 animate-pulse font-display text-xs tracking-[0.3em] text-(color:--game-gold-bright) uppercase"
        >
          {t("live-roulette.connecting")}
        </p>
      )}
    </section>
  );
}

/** Before sitting down: the brand, and a seat if there is one. */
function SeatGate({
  view,
  error,
  t,
  onSit,
}: {
  view: RouletteView;
  error: string | null;
  t: T;
  onSit: (seat: number) => void;
}) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 p-6 text-center">
      <h1
        className="font-display text-4xl font-black tracking-[0.2em] text-(color:--game-gold-bright) uppercase"
        data-testid="live-roulette.brand"
      >
        {t("live-roulette.brand")}
      </h1>
      {view.freeSeat === -1 ? (
        <p className="text-text-muted">{t("live-roulette.seat.full")}</p>
      ) : (
        <Button
          primary
          className="h-12 px-8 text-base"
          onClick={() => onSit(view.freeSeat)}
          data-testid="live-roulette.sit"
        >
          {t("live-roulette.seat.take")}
        </Button>
      )}
      {error && (
        <p
          role="alert"
          className="text-sm text-danger"
          data-testid="live-roulette.error"
        >
          {error}
        </p>
      )}
    </div>
  );
}

function TopControls({
  t,
  live,
  onTable,
  muted,
  onView,
  onMuted,
  dealerProblem,
}: {
  t: T;
  live: boolean;
  onTable: boolean;
  muted: boolean;
  onView: () => void;
  onMuted: () => void;
  dealerProblem: string | null;
}) {
  return (
    <div className="absolute top-4 left-4 flex max-w-[calc(100%-21rem)] flex-wrap items-center gap-2">
      {live && (
        <>
          <Button
            icon="video"
            pressed={onTable}
            onClick={onView}
            title={t("live-roulette.view.tableHint")}
          >
            {t("live-roulette.view.table")}
          </Button>
          <Button
            icon={muted ? "soundOff" : "soundOn"}
            onClick={onMuted}
            aria-label={t(
              muted ? "live-roulette.sound.on" : "live-roulette.sound.off"
            )}
            title={t(
              muted ? "live-roulette.sound.on" : "live-roulette.sound.off"
            )}
          />
        </>
      )}
      {dealerProblem && (
        <p
          role="status"
          className="rounded-md bg-(color:--game-ink)/70 px-3 py-1.5 text-xs text-text-muted"
        >
          {dealerProblem}
        </p>
      )}
    </div>
  );
}

/**
 * The controls: total bet, chips, the actions, and Spin. A panel in the
 * upper right, over the wall behind the dealer.
 */
function Console({
  view,
  phase,
  review,
  chip,
  balance,
  canRebet,
  board,
  error,
  t,
  actions,
  onLeave,
}: {
  view: RouletteView;
  phase: Phase;
  review: Round | null;
  chip: number;
  balance: number | null;
  canRebet: boolean;
  board: { open: boolean; toggle: () => void } | null;
  error: string | null;
  t: T;
  actions: {
    undo: () => void;
    clear: () => void;
    rebet: () => void;
    spin: () => void;
    selectChip: (value: number) => void;
  };
  onLeave: () => void;
}) {
  const staked = totalStake(view.bets);
  const betting = phase === "betting";
  return (
    <aside
      aria-label={t("live-roulette.controls")}
      className="absolute top-4 right-4 flex w-72 flex-col items-stretch gap-3 rounded-2xl border border-(color:--game-gold)/35 bg-(color:--game-ink)/55 p-3 shadow-2xl backdrop-blur-md"
    >
      <Status phase={phase} staked={staked} review={review} t={t} />

      <div
        role="group"
        aria-label={t("live-roulette.chips")}
        className="flex items-center justify-center gap-2"
      >
        {view.chipValues.map((value) => (
          <ChipButton
            key={value}
            value={value}
            label={t("live-roulette.chip", { value })}
            selected={chip === value}
            disabled={!betting || (balance !== null && value > balance)}
            onClick={() => actions.selectChip(value)}
          />
        ))}
      </div>

      <div className="flex items-center justify-center gap-1.5">
        {board && (
          <Button
            icon="board"
            pressed={board.open}
            onClick={board.toggle}
            disabled={!betting}
            aria-keyshortcuts="B"
            aria-label={t("live-roulette.view.board")}
            title={t("live-roulette.view.board")}
          />
        )}
        <Button
          icon="undo"
          onClick={actions.undo}
          disabled={!betting || view.placed === 0}
          aria-keyshortcuts="Backspace"
          aria-label={t("live-roulette.undo")}
          title={t("live-roulette.undo")}
        />
        <Button
          icon="clear"
          onClick={actions.clear}
          disabled={!betting || staked === 0}
          aria-label={t("live-roulette.clear")}
          title={t("live-roulette.clear")}
        />
        <Button
          icon="rebet"
          onClick={actions.rebet}
          disabled={!canRebet}
          aria-keyshortcuts="R"
          title={t("live-roulette.rebetHint")}
        >
          {t("live-roulette.rebet")}
        </Button>
      </div>

      <Button
        primary
        onClick={actions.spin}
        disabled={!betting || staked === 0}
        aria-keyshortcuts="Enter"
        className="h-12 text-base"
        data-testid="live-roulette.spin"
      >
        {t("live-roulette.spin")}
      </Button>

      {error && (
        <p
          role="alert"
          className="text-center text-xs text-danger"
          data-testid="live-roulette.error"
        >
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={onLeave}
        disabled={phase === "spinning" || view.spin !== null}
        className="min-h-8 self-center text-xs text-text-muted underline disabled:opacity-50"
      >
        {t("live-roulette.seat.leave")}
      </button>
    </aside>
  );
}

function Status({
  phase,
  staked,
  review,
  t,
}: {
  phase: Phase;
  staked: number;
  review: Round | null;
  t: T;
}) {
  if (phase === "spinning") {
    return (
      <div
        role="status"
        className="animate-pulse text-center font-display text-sm font-bold tracking-[0.3em] text-(color:--game-gold-bright) uppercase"
      >
        {t("live-roulette.noMoreBets")}
      </div>
    );
  }
  const showLast = staked === 0 && review;
  return (
    <div role="status" className="flex flex-col items-center font-display">
      <span className="text-[0.65rem] tracking-[0.3em] text-(color:--game-gold)/80 uppercase">
        {showLast
          ? t("live-roulette.lastSpin", { result: review.result })
          : t("live-roulette.totalBet")}
      </span>
      <span
        className={`text-2xl font-bold tabular-nums ${
          !showLast || review.returned > 0
            ? "text-(color:--game-gold-bright)"
            : "text-text-muted"
        }`}
        data-testid="live-roulette.total"
      >
        {showLast
          ? review.returned > 0
            ? t("live-roulette.win", { amount: formatChips(review.returned) })
            : t("live-roulette.noWin")
          : formatChips(staked)}
      </span>
    </div>
  );
}

const POCKET_FILL = {
  red: "pocket-red",
  black: "pocket-black",
  green: "pocket-green",
} as const;

function Pocket({ n, className }: { n: number; className: string }) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full border border-(color:--game-gold)/60 font-display font-bold text-(color:--game-ivory) tabular-nums ${className}`}
      style={{ background: slot(POCKET_FILL[pocketColor(n)]) }}
    >
      {n}
    </span>
  );
}

/** Recent results, newest first: a column in the lower left, clear of her head. */
function History({ results, t }: { results: readonly number[]; t: T }) {
  if (results.length === 0) return null;
  return (
    <ol
      aria-label={t("live-roulette.history")}
      className="absolute bottom-4 left-4 flex flex-col-reverse items-center gap-1.5 rounded-full border border-(color:--game-gold)/30 bg-(color:--game-ink)/60 px-1 py-2 backdrop-blur-sm"
      data-testid="live-roulette.history"
    >
      {results.map((n, i) => (
        <li key={results.length - i}>
          <Pocket
            n={n}
            className={i === 0 ? "size-8 text-sm" : "size-6 text-[0.7rem]"}
          />
        </li>
      ))}
    </ol>
  );
}

/** The winning number, over the settled wheel, and the way back to the table. */
function ResultBanner({
  round,
  t,
  onBetAgain,
}: {
  round: Round;
  t: T;
  onBetAgain: () => void;
}) {
  const won = round.returned > 0;
  return (
    <div
      className="absolute inset-x-0 bottom-6 mx-auto flex w-fit items-center gap-8 rounded-2xl border-2 p-3 shadow-2xl backdrop-blur-sm transition duration-300 starting:translate-y-4 starting:opacity-0"
      style={{
        borderColor: won ? slot("gold-bright") : fadeTo("gold", 0.5),
        background: won
          ? `linear-gradient(to bottom, ${fadeTo("crimson", 0.95)}, ${fadeTo("crimson-deep", 0.95)})`
          : fadeTo("ink", 0.85),
      }}
      data-testid="live-roulette.result"
    >
      <div role="status" className="flex items-center gap-5">
        <Pocket n={round.result} className="size-16 border-2 text-3xl" />
        <div className="flex flex-col">
          <span className="font-display text-xs tracking-[0.25em] text-(color:--game-gold)/90 uppercase">
            {describeResult(t, round.result)}
          </span>
          <span
            className={`font-display text-[26px] leading-tight font-black tracking-[0.15em] uppercase ${
              won
                ? "text-(color:--game-gold-bright)"
                : "text-(color:--game-ivory)"
            }`}
          >
            {won
              ? t("live-roulette.youWin", {
                  amount: formatChips(round.returned),
                })
              : t("live-roulette.noWin")}
          </span>
        </div>
      </div>
      <Button
        primary
        onClick={onBetAgain}
        aria-keyshortcuts="Enter"
        className="h-14 px-6 text-base"
      >
        {t("live-roulette.betAgain")}
        <Icon name="next" />
      </Button>
    </div>
  );
}

/**
 * The round as the panel shows it. A spin this panel asked for plays out on
 * the stage (or briefly, without one); when the ball lands the panel asks the
 * server to pay it (settle), shows the result while the dealer clears the
 * table, then opens betting again. A spin it didn't ask for (the page was
 * reloaded mid-spin) isn't replayed: it is paid at once.
 */
function useRound(
  view: RouletteView,
  act: PanelProps["act"],
  stageRef: RefObject<RouletteStageHandle | null>
) {
  const [phase, setPhase] = useState<Phase>("betting");
  const [review, setReview] = useState<Round | null>(null);
  /** This panel sent spin and waits for the server's answer. */
  const requested = useRef(false);
  /** The spin rounds seen, so a poll doesn't start one twice. */
  const seen = useRef<number | null>(null);
  const skip = useRef<(() => void) | null>(null);

  const play = useCallback(
    async (spin: Spin) => {
      setPhase("spinning");
      try {
        if (stageRef.current) await stageRef.current.spin(spin.result);
        else await sleep(NO_DEALER_SPIN_MS);
      } catch (err) {
        // The footage failed: the server's result stands, so pay it anyway.
        console.error("Dealer spin:", err);
      }
      await act({ type: "settle" });
      setReview({
        bets: spin.bets,
        result: spin.result,
        winners: spin.winners,
        returned: spin.returned,
      });
      setPhase("result");
      // The dealer clears the table behind the close-up, unless the player
      // bets again first.
      await Promise.race([
        (stageRef.current
          ? stageRef.current.clearTable()
          : sleep(RESULT_HOLD_MS)
        ).catch(() => sleep(RESULT_HOLD_MS)),
        new Promise<void>((done) => {
          skip.current = done;
        }),
      ]);
      skip.current = null;
      setPhase("betting");
      stageRef.current?.openBetting(spin.returned > 0);
      void stageRef.current?.closeWheel().catch((err: unknown) => {
        console.error("Dealer close-up:", err);
      });
    },
    [act, stageRef]
  );

  const spin = view.spin;
  useEffect(() => {
    if (!spin || seen.current === spin.round) return;
    seen.current = spin.round;
    if (requested.current) {
      requested.current = false;
      void play(spin);
    } else {
      void act({ type: "settle" });
    }
  }, [spin, play, act]);

  return {
    phase,
    review,
    spin: () => {
      requested.current = true;
      setPhase("spinning");
      void act({ type: "spin" }).then(() =>
        // Refused (the answer brought no spin): back to betting.
        window.setTimeout(() => {
          if (!requested.current) return;
          requested.current = false;
          setPhase("betting");
        }, 1500)
      );
    },
    betAgain: () => skip.current?.(),
  };
}

/** Reads the dealer manifest once; without it the board still plays. */
function useDealerLibrary(assets: PanelAssets): {
  library: DealerLibrary | null;
  error: string | null;
} {
  const [loaded, setLoaded] = useState<{
    library: DealerLibrary | null;
    error: string | null;
  }>({ library: null, error: null });
  // The assets object changes as the skin's files load; the manifest is read once.
  const first = useRef(assets);
  useEffect(() => {
    let stopped = false;
    loadDealerLibrary(first.current).then(
      (library) => {
        if (!stopped) setLoaded({ library, error: null });
      },
      (error: unknown) => {
        console.error("Dealer manifest:", error);
        if (!stopped) setLoaded({ library: null, error: String(error) });
      }
    );
    return () => {
      stopped = true;
    };
  }, []);
  return loaded;
}

/** A message that clears itself after a moment. */
function useNotice() {
  const [notice, setNotice] = useState<string | null>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const flash = (message: string) => {
    window.clearTimeout(timer.current);
    setNotice(message);
    timer.current = window.setTimeout(() => setNotice(null), NOTICE_MS);
  };
  return [notice, flash] as const;
}

/** Same-tab listeners for stored choices (the storage event is for other tabs). */
const storeListeners = new Set<() => void>();

function subscribeStore(listener: () => void): () => void {
  storeListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    storeListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function readStore(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    // Storage unavailable: the default.
    return null;
  }
}

/** A choice kept in localStorage, e.g. sound off; the default until hydrated. */
function useStoredChoice<V extends string>(
  key: string,
  values: readonly V[],
  fallback: V
) {
  const saved = useSyncExternalStore(
    subscribeStore,
    () => readStore(key),
    () => null
  );
  const value =
    saved !== null && (values as readonly string[]).includes(saved)
      ? (saved as V)
      : fallback;
  const choose = (next: V) => {
    try {
      localStorage.setItem(key, next);
    } catch {
      // Not critical.
    }
    for (const listener of storeListeners) listener();
  };
  return [value, choose] as const;
}

/**
 * Enter spins, Backspace undoes, R rebets, 1–4 pick a chip, and on the live
 * table B opens the board. On the result, Enter bets again.
 */
function useKeyboardShortcuts(
  root: RefObject<HTMLElement | null>,
  phase: Phase | null,
  actions: {
    undo: () => void;
    rebet: () => void;
    spin: () => void;
    betAgain: () => void;
    selectChip: (value: number) => void;
  },
  chipValues: readonly number[],
  toggleBoard: (() => void) | null
) {
  const latest = useRef(actions);
  useEffect(() => {
    latest.current = actions;
  });
  useEffect(() => {
    if (phase === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented)
        return;
      // Keys pressed with focus elsewhere on the page (the site's header, a
      // dialog) are theirs: only the panel and the bare page take shortcuts.
      const target = e.target as Element | null;
      const page = !target || target === document.body;
      if (!page && !root.current?.contains(target)) return;
      // Typing in a field is not a shortcut, and Enter and Backspace belong
      // to a control reached by keyboard.
      if (target?.closest("input, textarea, select, [contenteditable]")) return;
      const control = target?.closest("a, button, [role='button']");
      if (
        control?.matches(":focus-visible") &&
        (e.key === "Enter" || e.key === "Backspace")
      )
        return;
      const act = latest.current;
      if (phase === "result" && e.key === "Enter") {
        e.preventDefault();
        act.betAgain();
      }
      if (phase !== "betting") return;
      const chip = chipValues[Number(e.key) - 1];
      if (e.key === "Enter") {
        e.preventDefault();
        act.spin();
      } else if (e.key === "Backspace") {
        e.preventDefault();
        act.undo();
      } else if (e.key.toLowerCase() === "r") {
        act.rebet();
      } else if (e.key.toLowerCase() === "b" && toggleBoard) {
        toggleBoard();
      } else if (chip) {
        act.selectChip(chip);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [root, phase, chipValues, toggleBoard]);
}
