// The panel's controller: slots-demo's game controller, with the server as
// the authority. The server draws each spin, holds the Free Spins and Sprint
// Finish, and pays; the panel sends intents (spin, settle, pick, continue) and
// keeps what is only presentation: the bet being edited, Turbo, Autoplay, the
// reels' animation and the timers between steps.
//
// A spin's result arrives with the server's answer to "spin"; the reels land
// on it, then the panel sends "settle" and the server pays. A spin the panel
// didn't start (found on load) is settled at once, without animation.
import type { ActionRequest } from "@casino/sdk";
import { RULES } from "../rules/config";
import type { FreeSpins } from "../rules/engine";
import {
  canSpin,
  changeBet,
  type Outcome,
  type PresentationId,
  type ReelColumn,
  type ReelResult,
} from "../rules/slots";
import type { SymbolId } from "../rules/symbols";
import type { BonusView, SlotsView } from "../rules/view";
import {
  characterPlayback,
  defaultAutoplaySpins,
  isAutoplayCount,
  regularWinTiming,
  reelStopTime,
  timing,
} from "./config";
import { normalizeBetInput, pendingBet } from "./format";

export type SpinStatus = "idle" | "spinning" | "stopping";

export type SpinAnimation = Readonly<{
  id: number;
  kind: "paid" | "free";
  bet: number;
  from: readonly (readonly SymbolId[])[];
  result: ReelResult;
  outcome: Outcome;
  turbo: boolean;
}>;

/** An open Sprint Finish; "activation" is the panel's own lead-in. */
export type BonusShown = Omit<BonusView, "phase"> & {
  phase: BonusView["phase"] | "activation";
};

export type GameEvent =
  | {
      type: "button-accepted";
      control: "turbo" | "autoplay" | "sound" | "paytable" | "paytable-close";
    }
  | { type: "bet-changed"; direction: -1 | 1 }
  | { type: "spin-started"; spinId: number; manual: boolean }
  | {
      type: "reel-stopped";
      spinId: number;
      index: number;
      symbols: ReelColumn;
      /** Whether the reel's animation finished, or it was landed without one. */
      source: ReelStopSource;
    }
  | { type: "round-settled"; spinId: number; outcome: Outcome }
  | {
      type: "free-spins-phase";
      featureId: number;
      /** "skipped": ended before it completed, as the tutorial's SKIP does. */
      phase: "started" | "completed" | "ended" | "skipped";
    }
  | {
      type: "bonus-phase";
      entryId: number;
      phase: "started" | "completed" | "ended";
    }
  | { type: "bonus-picked"; entryId: number; index: number }
  | { type: "spin-cancelled"; spinId: number };

export type ReelStopSource = "animation-finished" | "recovery";

export type SlotGameState = {
  /** The player's chips, as the host last read them; null when unknown. */
  balance: number | null;
  bet: number;
  /** The bet field's unconfirmed text; never a feature's locked bet. */
  betDraft: string | null;
  win: number;
  /** The grid on show: only revealed columns while a spin lands. */
  reels: readonly (readonly SymbolId[])[];
  /** The spin the revealed columns belong to, kept after it is paid. */
  reelSpinId: number | null;
  stoppedReels: readonly number[];
  /** Busy from the spin request until the server has paid it. */
  status: SpinStatus;
  spin: SpinAnimation | null;
  outcome: Outcome | null;
  presentationId: PresentationId;
  turbo: boolean;
  sound: boolean;
  autoplay: boolean;
  autoplayRemaining: number;
  autoplayTotal: number;
  autoplayCompleted: number;
  autoplayStopping: boolean;
  notice: string;
  freeSpins: FreeSpins | null;
  bonus: BonusShown | null;
  bonusQueue: number;
};

type Translate = (
  key: string,
  vars?: Record<string, string | number>
) => string;

export type Connection = {
  act: (action: ActionRequest) => Promise<void>;
  t: Translate;
};

type Timer = ReturnType<typeof setTimeout>;

/** Whether the characters have been left alone long enough to idle-animate. */
export function createActivity() {
  const listeners = new Set<() => void>();
  let inactive = false;
  let busy = false;
  let timer: Timer | undefined;
  const publish = (value: boolean) => {
    if (inactive === value) return;
    inactive = value;
    listeners.forEach((listener) => listener());
  };
  const clearTimer = () => {
    clearTimeout(timer);
    timer = undefined;
  };
  function notify() {
    clearTimer();
    publish(false);
    if (listeners.size && !busy && !document.hidden) {
      timer = setTimeout(() => {
        timer = undefined;
        if (!busy && !document.hidden) publish(true);
      }, characterPlayback.inactivityMs);
    }
  }
  const onControl = (event: Event) => {
    if (
      event.target instanceof Element &&
      event.target.closest("[data-character-activity]")
    )
      notify();
  };
  const onKey = (event: KeyboardEvent) => {
    if (
      event.key === "Enter" ||
      event.key === " " ||
      event.key.startsWith("Arrow")
    )
      onControl(event);
  };
  const types = ["pointerdown", "click", "input", "change"] as const;
  return {
    notify,
    /** True through spins and features; idling waits until they settle. */
    setBusy(value: boolean) {
      busy = value;
      notify();
    },
    snapshot: () => inactive,
    subscribe(listener: () => void) {
      listeners.add(listener);
      if (listeners.size === 1) {
        for (const type of types)
          document.addEventListener(type, onControl, true);
        document.addEventListener("keydown", onKey, true);
        document.addEventListener("visibilitychange", notify);
        notify();
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size) return;
        clearTimer();
        inactive = false;
        for (const type of types)
          document.removeEventListener(type, onControl, true);
        document.removeEventListener("keydown", onKey, true);
        document.removeEventListener("visibilitychange", notify);
      };
    },
  };
}

export type Activity = ReturnType<typeof createActivity>;

export type ControllerOptions = {
  /**
   * The panel reports when a regular win's symbol bursts have played
   * (`symbolBurstsCompleted`), and Autoplay waits for them.
   */
  awaitSymbolBursts?: boolean;
  onEvent?: (event: GameEvent) => void;
  schedule?: (callback: () => void, delay: number) => Timer;
  cancel?: (timer: Timer) => void;
};

/** Whether two parts of the view differ (they arrive as new objects each poll). */
const differs = (a: unknown, b: unknown): boolean =>
  JSON.stringify(a) !== JSON.stringify(b);

export function createSlotGameController(options: ControllerOptions = {}) {
  const schedule = options.schedule ?? setTimeout;
  const cancel = options.cancel ?? clearTimeout;
  const listeners = new Set<() => void>();
  const activity = createActivity();
  let connection: Connection = {
    act: () => Promise.resolve(),
    t: (key) => key,
  };
  const t: Translate = (key, vars) => connection.t(key, vars);
  let state: SlotGameState = {
    balance: null,
    bet: RULES.initialBet,
    betDraft: null,
    win: 0,
    reels: [],
    reelSpinId: null,
    stoppedReels: [],
    status: "idle",
    spin: null,
    outcome: null,
    presentationId: "base",
    turbo: false,
    sound: true,
    autoplay: false,
    autoplayRemaining: 0,
    autoplayTotal: 0,
    autoplayCompleted: 0,
    autoplayStopping: false,
    notice: "",
    freeSpins: null,
    bonus: null,
    bonusQueue: 0,
  };
  let active = false;
  /** Whether the first view of the machine has been taken in. */
  let joined = false;
  /** A spin asked for and not yet seen in a view. */
  let awaiting: { free: boolean; fromAutoplay: boolean } | null = null;
  let awaitingCheck: Timer | undefined;
  /** The spin sent to be settled, and whether this panel animated it. */
  let settling: { spin: SpinAnimation; shown: boolean } | null = null;
  let settleCheck: Timer | undefined;
  /** The unpaid spin in the latest view, if any. */
  let pendingId: number | undefined;
  /** Spins already handled, so a repeated view never starts one twice. */
  const handled = new Set<number>();
  const stopped = new Set<number>();
  let resultTimer: Timer | undefined;
  let autoTimer: Timer | undefined;
  let watchdog: Timer | undefined;
  let featureTimer: Timer | undefined;
  let bonusTimer: Timer | undefined;
  /** A regular win waiting for its symbol bursts before Autoplay goes on. */
  let burstWait:
    | { spinId: number; complete: boolean; finish?: () => void }
    | undefined;
  /** The latest Sprint Finish the server showed, for the activation lead-in. */
  let latestBonus: BonusView | null = null;

  const clear = (timer: Timer | undefined) => {
    if (timer !== undefined) cancel(timer);
  };
  function emit(event: GameEvent) {
    // Optional integrations never control results or timing.
    try {
      options.onEvent?.(event);
    } catch {
      /* Play goes on without audio. */
    }
  }
  function publish(update: Partial<SlotGameState>) {
    state = { ...state, ...update };
    listeners.forEach((listener) => listener());
  }
  const send = (action: ActionRequest) => connection.act(action);

  const featureBusy = () =>
    state.freeSpins !== null || state.bonus !== null || state.bonusQueue > 0;
  const betLocked = () =>
    !active || state.status !== "idle" || state.autoplay || featureBusy();
  const settleBusy = () =>
    activity.setBusy(state.status !== "idle" || featureBusy());

  function applyBet(bet: number) {
    const previous = state.bet;
    if (previous === bet && state.betDraft === null) return;
    publish({ bet, betDraft: null });
    if (bet !== previous)
      emit({ type: "bet-changed", direction: bet > previous ? 1 : -1 });
  }

  function stopAutoplay() {
    clear(autoTimer);
    autoTimer = undefined;
    publish({
      autoplay: false,
      autoplayRemaining: 0,
      autoplayStopping:
        state.autoplay &&
        state.status !== "idle" &&
        state.spin?.kind === "paid",
    });
    settleBusy();
  }

  function canAffordAutoplay(bet: number, count: number): boolean {
    return (
      isAutoplayCount(count) &&
      state.balance !== null &&
      canSpin(state.balance, bet) &&
      state.balance >= bet * count
    );
  }

  function startAutoplay(count: number): boolean {
    if (
      !active ||
      state.autoplay ||
      state.autoplayStopping ||
      state.status !== "idle" ||
      featureBusy()
    )
      return false;
    const bet = pendingBet(state.bet, state.betDraft);
    if (!canAffordAutoplay(bet, count)) {
      publish({ notice: t("sprint-royale.notice.autoplayRefused") });
      return false;
    }
    activity.notify();
    publish({
      autoplay: true,
      autoplayRemaining: count,
      autoplayTotal: count,
      autoplayCompleted: 0,
      autoplayStopping: false,
    });
    if (!startSpin(true)) return false;
    emit({ type: "button-accepted", control: "autoplay" });
    return true;
  }

  /** Shows the Sprint Finish board, after the activation lead-in if any. */
  function beginBonus(bonus: BonusView, activation: boolean) {
    clear(resultTimer);
    resultTimer = undefined;
    clear(autoTimer);
    autoTimer = undefined;
    clear(bonusTimer);
    publish({
      bonus: { ...bonus, phase: activation ? "activation" : bonus.phase },
      presentationId: "bonus",
      win: activation ? state.win : bonus.totalWin,
      autoplay: false,
      autoplayRemaining: 0,
      notice: t("sprint-royale.notice.bonusStart"),
    });
    activity.setBusy(true);
    if (!activation) {
      emit({ type: "bonus-phase", entryId: bonus.id, phase: "started" });
      if (bonus.phase === "completed")
        emit({ type: "bonus-phase", entryId: bonus.id, phase: "completed" });
      return;
    }
    bonusTimer = schedule(() => {
      bonusTimer = undefined;
      const shown = state.bonus;
      if (!active || shown?.id !== bonus.id || shown.phase !== "activation")
        return;
      publish({
        bonus: { ...shown, phase: latestBonus?.phase ?? "selecting" },
        win: 0,
      });
      emit({ type: "bonus-phase", entryId: bonus.id, phase: "started" });
    }, timing.resultDisplayMs);
  }

  function queueFeatureSpin(delay: number) {
    clear(featureTimer);
    const feature = state.freeSpins;
    if (!feature) return;
    featureTimer = schedule(() => {
      featureTimer = undefined;
      if (active && state.freeSpins?.id === feature.id) startSpin(false, true);
    }, delay);
  }

  function queueFeatureReturn(delay: number = timing.freeSpinSummaryMs) {
    clear(featureTimer);
    const feature = state.freeSpins;
    if (!feature) return;
    featureTimer = schedule(() => {
      featureTimer = undefined;
      if (
        active &&
        state.freeSpins?.id === feature.id &&
        state.freeSpins.phase === "completed"
      )
        void send({ type: "continue" });
    }, delay);
  }

  /**
   * Asks the server to pay the spin being settled, and asks again while the
   * views still show it unpaid: a settle lost on the way never strands it.
   */
  function sendSettle() {
    const id = settling?.spin.id;
    clear(settleCheck);
    settleCheck = undefined;
    void send({ type: "settle" }).then(() => {
      clear(settleCheck);
      settleCheck = schedule(() => {
        settleCheck = undefined;
        if (active && settling?.spin.id === id && pendingId === id)
          sendSettle();
      }, timing.retryMs);
    });
  }

  function startSpin(fromAutoplay = false, freeSpin = false): boolean {
    if (!active || state.status !== "idle" || (state.autoplay && !fromAutoplay))
      return false;
    if (state.bonus || (!freeSpin && state.bonusQueue > 0)) return false;
    const feature = state.freeSpins;
    if (
      freeSpin
        ? !feature || feature.phase === "completed" || feature.remaining <= 0
        : feature !== null
    )
      return false;
    activity.notify();
    const paidBet = pendingBet(state.bet, state.betDraft);
    if (
      !freeSpin &&
      (state.balance === null || !canSpin(state.balance, paidBet))
    ) {
      stopAutoplay();
      publish({
        notice: Number.isNaN(paidBet)
          ? t("sprint-royale.notice.invalidBet", { min: RULES.minimumBet })
          : t("sprint-royale.notice.short"),
      });
      return false;
    }
    if (!freeSpin) applyBet(paidBet);
    clear(resultTimer);
    resultTimer = undefined;
    clear(autoTimer);
    autoTimer = undefined;
    clear(featureTimer);
    featureTimer = undefined;
    awaiting = { free: freeSpin, fromAutoplay };
    publish({
      status: "spinning",
      win: 0,
      outcome: null,
      presentationId: "base",
      notice: t(
        freeSpin ? "sprint-royale.notice.free" : "sprint-royale.notice.spinning"
      ),
    });
    activity.setBusy(true);
    void send(
      freeSpin ? { type: "spin" } : { type: "spin", amount: paidBet }
    ).then(() => {
      // A refused spin leaves no new spin in the view: let the panel go.
      clear(awaitingCheck);
      awaitingCheck = schedule(() => {
        awaitingCheck = undefined;
        if (awaiting && active) refused();
      }, 1_500);
    });
    return true;
  }

  function refused() {
    awaiting = null;
    publish({ status: "idle" });
    stopAutoplay();
  }

  function animate(spin: SlotsView["spin"] & object, fromAutoplay: boolean) {
    clear(awaitingCheck);
    awaitingCheck = undefined;
    awaiting = null;
    handled.add(spin.id);
    stopped.clear();
    const animation: SpinAnimation = Object.freeze({
      id: spin.id,
      kind: spin.kind,
      bet: spin.bet,
      from: state.reels,
      result: spin.result,
      outcome: spin.outcome,
      turbo: state.turbo,
    });
    burstWait = undefined;
    publish({
      status: "spinning",
      spin: animation,
      reelSpinId: spin.id,
      stoppedReels: [],
    });
    emit({
      type: "spin-started",
      spinId: spin.id,
      manual: !fromAutoplay && spin.kind === "paid",
    });
    // Land every reel if the animation never reports its finish.
    watchdog = schedule(
      () => {
        for (let index = 0; index < 5; index += 1) reelStopped(spin.id, index);
      },
      reelStopTime(animation.turbo, 4) + 1_500
    );
  }

  function reelStopped(
    id: number,
    index: number,
    source: ReelStopSource = "recovery"
  ) {
    if (
      !active ||
      !state.spin ||
      state.spin.id !== id ||
      settling?.spin.id === id ||
      stopped.has(index) ||
      !Number.isInteger(index) ||
      index < 0 ||
      index > 4
    )
      return;
    const spin = state.spin;
    stopped.add(index);
    emit({
      type: "reel-stopped",
      spinId: id,
      index,
      symbols: spin.result[index]!,
      source,
    });
    const reels = state.reels.map((column, reel) =>
      reel === index ? spin.result[index]! : column
    );
    const stoppedReels = [...stopped];
    if (stopped.size < 5) {
      publish({ reels, stoppedReels, status: "stopping" });
      return;
    }
    clear(watchdog);
    watchdog = undefined;
    publish({ reels, stoppedReels, status: "stopping" });
    settling = { spin, shown: true };
    sendSettle();
  }

  /** The server has paid `spin`: show its result and go on to the next step. */
  function settled(spin: SpinAnimation, shown: boolean, view: SlotsView) {
    settling = null;
    clear(settleCheck);
    settleCheck = undefined;
    const outcome = spin.outcome;
    const feature = view.freeSpins;
    const presentationId = shown ? outcome.presentationId : "base";
    publish({
      reels: spin.result,
      stoppedReels: [],
      status: "idle",
      spin: null,
      outcome: shown ? outcome : null,
      win: shown ? outcome.totalWin : state.win,
      presentationId,
      freeSpins: feature,
      bonusQueue: view.bonusQueue,
      ...(spin.kind === "paid" && (state.autoplay || state.autoplayStopping)
        ? {
            autoplayCompleted: state.autoplayCompleted + 1,
            autoplayRemaining: state.autoplay
              ? Math.max(0, state.autoplayRemaining - 1)
              : 0,
          }
        : {}),
      autoplayStopping: false,
      notice:
        feature?.phase === "completed"
          ? t("sprint-royale.notice.freeDone")
          : t(
              outcome.bonusActivated
                ? "sprint-royale.notice.resultBonus"
                : "sprint-royale.notice.result",
              { count: outcome.wins.length }
            ),
    });
    if (shown) emit({ type: "round-settled", spinId: spin.id, outcome });
    if (!shown) {
      // Found on load: carry on from where the machine is.
      resume(view);
      return;
    }
    if (feature) {
      // Paid Autoplay never runs into, or resumes after, a feature.
      stopAutoplay();
      if (spin.kind === "paid")
        emit({
          type: "free-spins-phase",
          featureId: feature.id,
          phase: "started",
        });
      if (feature.phase === "completed") {
        emit({
          type: "free-spins-phase",
          featureId: feature.id,
          phase: "completed",
        });
        queueFeatureReturn();
      } else {
        // A capped Scatter result shows Base while its symbols still play.
        const hold =
          presentationId === "base" && !outcome.freeSpinsActivated
            ? 0
            : timing.resultDisplayMs;
        queueFeatureSpin(hold + timing.freeSpinGapMs);
      }
      return;
    }
    if (view.bonus) {
      stopAutoplay();
      beginBonus(view.bonus, true);
      return;
    }
    // A paid spin's ordinary win holds for its bursts; features keep theirs.
    const regularWin = spin.kind === "paid" && presentationId === "winning";
    const hold =
      presentationId === "base"
        ? 0
        : regularWin
          ? regularWinTiming.holdMs
          : timing.resultDisplayMs;
    const barrier: typeof burstWait =
      regularWin && options.awaitSymbolBursts
        ? { spinId: spin.id, complete: false }
        : undefined;
    burstWait = barrier;
    const queueAutoplay = (delay: number) => {
      autoTimer = schedule(() => {
        autoTimer = undefined;
        if (active && state.autoplay) startSpin(true);
      }, delay);
    };
    const finishResult = () => {
      if (barrier && !barrier.complete) {
        barrier.finish = finishResult;
        return;
      }
      if (active && state.status === "idle")
        publish({ presentationId: "base" });
      if (barrier) {
        burstWait = undefined;
        if (active && state.autoplay && state.autoplayRemaining > 0)
          queueAutoplay(timing.autoplayGapMs);
      }
    };
    if (hold)
      resultTimer = schedule(() => {
        resultTimer = undefined;
        finishResult();
      }, hold);
    if (
      state.autoplay &&
      state.autoplayRemaining > 0 &&
      state.balance !== null &&
      canSpin(state.balance, state.bet)
    ) {
      if (!barrier) queueAutoplay(hold + timing.autoplayGapMs);
    } else {
      const short = state.autoplay && state.autoplayRemaining > 0;
      stopAutoplay();
      if (short) publish({ notice: t("sprint-royale.notice.autoplayStopped") });
    }
  }

  /** Picks up Free Spins or a Sprint Finish already in progress. */
  function resume(view: SlotsView) {
    const feature = view.freeSpins;
    publish({ freeSpins: feature, bonusQueue: view.bonusQueue });
    if (feature) {
      emit({
        type: "free-spins-phase",
        featureId: feature.id,
        phase: "started",
      });
      activity.setBusy(true);
      if (feature.phase === "completed") {
        emit({
          type: "free-spins-phase",
          featureId: feature.id,
          phase: "completed",
        });
        queueFeatureReturn();
      } else queueFeatureSpin(timing.freeSpinGapMs);
    } else if (view.bonus) beginBonus(view.bonus, false);
    else settleBusy();
  }

  /** Follows the open Sprint Finish and the end of features while idle. */
  function follow(view: SlotsView) {
    const shown = state.bonus;
    const next = view.bonus;
    if (state.freeSpins && !view.freeSpins) {
      const ended = state.freeSpins;
      clear(featureTimer);
      featureTimer = undefined;
      publish({
        freeSpins: null,
        presentationId: "base",
        notice: t("sprint-royale.notice.freeOver"),
      });
      emit({
        type: "free-spins-phase",
        featureId: ended.id,
        phase: ended.phase === "completed" ? "ended" : "skipped",
      });
    } else if (differs(state.freeSpins, view.freeSpins))
      publish({ freeSpins: view.freeSpins });
    if (state.bonusQueue !== view.bonusQueue)
      publish({ bonusQueue: view.bonusQueue });
    if (shown && shown.id !== next?.id) {
      clear(bonusTimer);
      bonusTimer = undefined;
      publish({ bonus: null });
      emit({ type: "bonus-phase", entryId: shown.id, phase: "ended" });
      if (!next)
        publish({
          presentationId: "base",
          notice: t("sprint-royale.notice.bonusDone"),
        });
    }
    if (next && state.bonus?.id !== next.id && !view.freeSpins) {
      beginBonus(next, false);
    } else if (next && state.bonus?.id === next.id) {
      const current = state.bonus;
      const picked = next.selections.filter(
        (pick) => !current.selections.some((s) => s.index === pick.index)
      );
      const phase = current.phase === "activation" ? "activation" : next.phase;
      if (picked.length || phase !== current.phase)
        publish({
          bonus: { ...next, phase },
          win: phase === "activation" ? state.win : next.totalWin,
        });
      for (const pick of picked)
        emit({ type: "bonus-picked", entryId: next.id, index: pick.index });
      if (phase === "completed" && current.phase !== "completed")
        emit({ type: "bonus-phase", entryId: next.id, phase: "completed" });
    }
    const feature = state.freeSpins;
    if (feature && featureTimer === undefined && !awaiting) {
      // Free Spins wait on nothing here: a spin or Continue was lost or
      // refused on the way, so ask again (the host shows any refusal).
      if (feature.phase === "completed") queueFeatureReturn(timing.retryMs);
      else queueFeatureSpin(timing.retryMs);
    }
    settleBusy();
  }

  /** Takes in the host's latest view of the table and the player's chips. */
  function sync(view: SlotsView | null, balance: number | null) {
    if (balance !== state.balance) publish({ balance });
    if (!active || !view || view.yourSeat < 0) return;
    latestBonus = view.bonus;
    pendingId = view.spin?.id;
    if (!joined) {
      joined = true;
      publish({ reels: view.reels });
      for (const id of [view.last?.id, view.spin?.id])
        if (id !== undefined) handled.add(id);
      if (view.spin) {
        // A spin from before this panel opened: pay it now, unseen.
        settling = {
          spin: { ...view.spin, from: view.reels, turbo: false },
          shown: false,
        };
        sendSettle();
        return;
      }
      resume(view);
      return;
    }
    const pending = view.spin;
    if (settling) {
      if (
        pending?.id !== settling.spin.id &&
        view.last?.id === settling.spin.id
      )
        settled(settling.spin, settling.shown, view);
      else if (view.freeSpins && differs(state.freeSpins, view.freeSpins))
        publish({ freeSpins: view.freeSpins });
      return;
    }
    if (pending && !handled.has(pending.id)) {
      if (awaiting) {
        animate(pending, awaiting.fromAutoplay);
        publish({ freeSpins: view.freeSpins });
      } else {
        handled.add(pending.id);
        settling = {
          spin: { ...pending, from: state.reels, turbo: false },
          shown: false,
        };
        sendSettle();
      }
      return;
    }
    if (state.status !== "idle") {
      if (view.freeSpins && differs(state.freeSpins, view.freeSpins))
        publish({ freeSpins: view.freeSpins });
      return;
    }
    if (view.reels.length && differs(state.reels, view.reels))
      publish({ reels: view.reels });
    follow(view);
  }

  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    activity,
    connect(next: Connection) {
      connection = next;
    },
    sync,
    mount() {
      active = true;
    },
    dispose() {
      active = false;
      for (const timer of [
        resultTimer,
        autoTimer,
        watchdog,
        featureTimer,
        bonusTimer,
        awaitingCheck,
        settleCheck,
      ])
        clear(timer);
      resultTimer =
        autoTimer =
        watchdog =
        featureTimer =
        bonusTimer =
          undefined;
      awaitingCheck = settleCheck = undefined;
      pendingId = undefined;
      if (state.spin) emit({ type: "spin-cancelled", spinId: state.spin.id });
      burstWait = undefined;
      // The server keeps the spin; the next panel pays it.
      joined = false;
      awaiting = null;
      settling = null;
      handled.clear();
      state = {
        ...state,
        spin: null,
        status: "idle",
        stoppedReels: [],
        autoplay: false,
        autoplayRemaining: 0,
        autoplayStopping: false,
        presentationId: "base",
        bonus: null,
      };
      activity.setBusy(false);
    },
    spin: () => startSpin(false),
    pickBonus(entryId: number, index: number): boolean {
      const bonus = state.bonus;
      if (
        !active ||
        state.freeSpins ||
        state.status !== "idle" ||
        bonus?.id !== entryId ||
        bonus.phase !== "selecting" ||
        bonus.selections.some((pick) => pick.index === index)
      )
        return false;
      activity.notify();
      void send({ type: "pick", spot: String(index) });
      return true;
    },
    continueBonus(entryId: number): boolean {
      if (
        !active ||
        state.freeSpins ||
        state.bonus?.id !== entryId ||
        state.bonus.phase !== "completed"
      )
        return false;
      activity.notify();
      void send({ type: "continue" });
      return true;
    },
    reelStopped,
    /** The panel's symbol bursts for `spinId` have played. */
    symbolBurstsCompleted(spinId: number) {
      if (!active || burstWait?.spinId !== spinId || burstWait.complete) return;
      burstWait.complete = true;
      burstWait.finish?.();
    },
    editBet(value: string) {
      if (betLocked()) return;
      activity.notify();
      publish({ betDraft: value });
    },
    commitBet() {
      if (betLocked() || state.betDraft === null) return;
      applyBet(normalizeBetInput(state.betDraft, state.bet));
    },
    cancelBetEdit() {
      if (!betLocked() && state.betDraft !== null) publish({ betDraft: null });
    },
    changeBet(direction: -1 | 1) {
      if (betLocked()) return;
      activity.notify();
      const current =
        state.betDraft === null
          ? state.bet
          : normalizeBetInput(state.betDraft, state.bet);
      applyBet(changeBet(current, direction));
    },
    toggleTurbo() {
      activity.notify();
      publish({ turbo: !state.turbo });
      emit({ type: "button-accepted", control: "turbo" });
    },
    setSound(enabled: boolean) {
      if (state.sound !== enabled) publish({ sound: enabled });
    },
    buttonAccepted(control: "paytable" | "paytable-close") {
      emit({ type: "button-accepted", control });
    },
    startAutoplay,
    canAffordAutoplay,
    stopAutoplay() {
      if (!state.autoplay) return;
      activity.notify();
      stopAutoplay();
      emit({ type: "button-accepted", control: "autoplay" });
    },
    toggleAutoplay() {
      activity.notify();
      if (state.autoplay) {
        stopAutoplay();
        emit({ type: "button-accepted", control: "autoplay" });
        return;
      }
      startAutoplay(defaultAutoplaySpins);
    },
  };
}

export type SlotGameController = ReturnType<typeof createSlotGameController>;
