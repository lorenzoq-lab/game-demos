// slots-demo's audio session: turns the controller's events into the
// adapter's cues, keeps the player's sound setting, and waits for a gesture
// before playing, as browsers require. No results, payouts or timing depend on
// it; every asynchronous step is guarded by a session epoch. Landing cues
// follow the reels' animations, and a round's result cue waits until the
// final board is on screen.
import { BONUS } from "../../rules/config";
import type { GameEvent } from "../controller";
import { AUDIO_IDS, SprintRoyaleAudio, type AudioId } from "./adapter";

/** The cues the first moments need, fetched before the first Play. */
export const essentialAudioIds = [
  "ui-click",
  "bet-up",
  "bet-down",
  "spin-start",
  "reel-stop",
  "music-main-loop-v2",
] as const satisfies readonly AudioId[];

type Settlement = Extract<GameEvent, { type: "round-settled" }>;
type AudioOptions = {
  /** Hold all playback until startFromGesture (the welcome screen's Play). */
  deferPlayback?: boolean;
};

export type GameAudioState = {
  /** The player's setting; whether sound can play is `status`. */
  enabled: boolean;
  status:
    | "preparing"
    | "locked"
    | "loading"
    | "ready"
    | "degraded"
    | "unavailable";
  error?: string;
};

/** slots-demo's key: true means muted; none means sound on. */
const preferenceKey = "sprint-royale-audio-muted";
const initialState: GameAudioState = { enabled: true, status: "preparing" };

function savedPreference(): boolean {
  try {
    return localStorage.getItem(preferenceKey) !== "true";
  } catch {
    return true;
  }
}

export function createGameAudio(
  source: (id: AudioId) => Promise<ArrayBuffer>,
  options: AudioOptions = {}
) {
  const listeners = new Set<() => void>();
  let state = initialState;
  let adapter: SprintRoyaleAudio | undefined;
  let active = false;
  let ready = false;
  let unlocking = false;
  let pendingPlayback = false;
  let listeningForUnlock = false;
  let playbackAllowed = !options.deferPlayback;
  let prefetchRequested = false;
  let clips: Promise<boolean> | undefined;
  let epoch = 0;
  let spinId: number | null = null;
  let lastSpinId = 0;
  let featureId: number | null = null;
  let lastFeatureId = 0;
  let featureCompleted = false;
  let bonusId: number | null = null;
  let lastBonusId = 0;
  let bonusCompleted = false;
  const bonusPicks = new Set<number>();
  const stopped = new Set<number>();
  const unrevealedReels = new Set<number>();
  let settlement: { event: Settlement; following: GameEvent[] } | undefined;
  let removeContextListener: (() => void) | undefined;

  function publish(update: Partial<GameAudioState>) {
    state = { ...state, ...update };
    listeners.forEach((listener) => listener());
  }
  function failure(error: unknown) {
    if (!active) return;
    publish({
      error:
        error instanceof Error ? error.message : "Optional audio unavailable.",
      status: ready ? "degraded" : state.status,
    });
  }
  function safely(action: () => unknown) {
    try {
      void Promise.resolve(action()).catch(failure);
    } catch (error) {
      failure(error);
    }
  }
  function canPlayDecodedAudio(): boolean {
    return Boolean(
      active &&
      playbackAllowed &&
      state.enabled &&
      adapter &&
      !adapter.muted &&
      !adapter.needsGesture &&
      adapter.ctx?.state === "running" &&
      !document.hidden
    );
  }
  function playable(): boolean {
    return ready && canPlayDecodedAudio();
  }
  function requireGesture() {
    if (!active || !adapter) return;
    ++epoch;
    unlocking = false;
    ready = false;
    pendingPlayback = playbackAllowed && state.enabled;
    listenForUnlock(pendingPlayback);
    publish({ status: "locked" });
    // The adapter pauses itself when the tab hides; that never changes the
    // player's setting.
  }
  function onVisibility() {
    if (document.hidden) requireGesture();
  }
  function listenForUnlock(listen: boolean) {
    if (listeningForUnlock === listen) return;
    listeningForUnlock = listen;
    for (const type of ["pointerdown", "click", "keydown"] as const) {
      if (listen) document.addEventListener(type, onGesture, true);
      else document.removeEventListener(type, onGesture, true);
    }
  }
  function onGesture(event: Event) {
    if (!event.isTrusted || !pendingPlayback || !state.enabled) return;
    // The Sound button changes the setting itself; any other interaction
    // can unlock pending audio.
    if (
      event.target instanceof Element &&
      event.target.closest("[data-sound-toggle]")
    )
      return;
    attemptPlayback(true);
  }
  function attachContextListener(audio: SprintRoyaleAudio) {
    removeContextListener?.();
    const context = audio.ctx;
    if (!context) return;
    const changed = () => {
      if (
        active &&
        state.enabled &&
        state.status !== "locked" &&
        context.state !== "running"
      ) {
        requireGesture();
        safely(() => audio.pause());
      }
    };
    context.addEventListener("statechange", changed);
    removeContextListener = () =>
      context.removeEventListener("statechange", changed);
  }
  function prepare() {
    try {
      adapter = new SprintRoyaleAudio({
        source,
        storageKey: preferenceKey,
        onError: failure,
      });
      // Reading the setting never writes it or creates an AudioContext.
      if (adapter.muted === state.enabled) adapter.mute(!state.enabled);
      if (prefetchRequested && state.enabled && !playbackAllowed)
        adapter.prefetch(essentialAudioIds);
      publish({ status: "locked" });
      attemptPlayback(false);
    } catch (error) {
      failure(error);
      publish({ status: "unavailable" });
    }
  }
  function toggleFromGesture() {
    if (!active) return;
    const enabled = !state.enabled;
    ++epoch;
    unlocking = false;
    ready = false;
    publish({
      enabled,
      status: adapter ? "locked" : state.status,
      error: undefined,
    });
    pendingPlayback = enabled;
    listenForUnlock(enabled);
    const audio = adapter;
    // Only an explicit change writes the setting.
    if (audio) safely(() => audio.mute(!enabled));
    else {
      try {
        localStorage.setItem(preferenceKey, String(!enabled));
      } catch {
        /* The setting still holds for this page. */
      }
    }
    if (!enabled) {
      if (audio)
        safely(() => {
          audio.stopSpin();
          audio.stopMusic();
          audio.pause();
        });
      return;
    }
    attemptPlayback(true);
  }
  function attemptPlayback(fromGesture: boolean) {
    if (
      !active ||
      !playbackAllowed ||
      !state.enabled ||
      document.hidden ||
      playable()
    )
      return;
    pendingPlayback = true;
    listenForUnlock(true);
    const audio = adapter;
    if (!audio) {
      if (state.status === "unavailable") {
        publish({ status: "preparing", error: undefined });
        prepare();
      }
      return;
    }
    // A blocked resume() may never settle: a real gesture retries the same
    // context rather than waiting on it.
    if (unlocking && (!fromGesture || audio.ctx?.state !== "suspended")) return;
    const token = ++epoch;
    ready = false;
    unlocking = true;
    publish({ status: fromGesture ? "loading" : "locked", error: undefined });
    let pendingUnlock: Promise<boolean>;
    try {
      pendingUnlock = audio.unlock(fromGesture);
      attachContextListener(audio);
    } catch (error) {
      unlocking = false;
      failure(error);
      publish({ status: "unavailable" });
      return;
    }
    // Decode while unlocking, so the first Spin after it has its sounds.
    const pendingClips = (clips ??= Promise.resolve().then(() =>
      audio.load(AUDIO_IDS)
    ));
    void pendingClips.catch(() => {
      if (clips === pendingClips) clips = undefined;
    });
    void pendingUnlock
      .then(async (unlocked) => {
        if (!active || token !== epoch) return;
        if (!unlocked) {
          unlocking = false;
          publish({ status: "locked" });
          return;
        }
        const loaded = await pendingClips;
        if (!active || token !== epoch || document.hidden) return;
        if (audio.ctx?.state !== "running" || audio.needsGesture) {
          requireGesture();
          return;
        }
        ready = true;
        unlocking = false;
        pendingPlayback = false;
        listenForUnlock(false);
        publish({ status: loaded ? "ready" : "degraded" });
        safely(() =>
          audio.startMusic(
            featureId === null ? "music-main-loop-v2" : "music-free-spins-loop"
          )
        );
        if (spinId !== null) safely(() => audio.startSpin());
        if (fromGesture) safely(() => audio.play("ui-click"));
      })
      .catch((error: unknown) => {
        if (active && token === epoch) {
          unlocking = false;
          failure(error);
          publish({ status: "unavailable" });
        }
      });
  }
  function clearSpin() {
    spinId = null;
    stopped.clear();
    unrevealedReels.clear();
    settlement = undefined;
  }
  /** The reels now on screen; a held settlement plays once all five are. */
  function revealReels(id: number, reels: readonly number[]) {
    if (!active || id !== spinId) return;
    for (const index of reels) unrevealedReels.delete(index);
    if (settlement && unrevealedReels.size === 0) {
      const { event, following } = settlement;
      handleEvent(event);
      for (const phase of following) handleEvent(phase);
    }
  }
  function handleEvent(event: GameEvent) {
    if (!active) return;
    if (
      settlement &&
      (event.type === "free-spins-phase" ||
        event.type === "bonus-phase" ||
        event.type === "bonus-picked")
    ) {
      settlement.following.push(event);
      return;
    }
    const audio = adapter;
    const on = playable() && audio;
    if (event.type === "free-spins-phase") {
      if (event.phase === "started") {
        if (event.featureId <= lastFeatureId) return;
        lastFeatureId = event.featureId;
        featureId = event.featureId;
        featureCompleted = false;
        if (on) safely(() => audio.startMusic("music-free-spins-loop"));
      } else if (event.featureId === featureId) {
        if (event.phase === "completed" && !featureCompleted) {
          featureCompleted = true;
          if (on) safely(() => audio.celebrate("feature_end"));
        } else if (
          event.phase === "skipped" ||
          (event.phase === "ended" && featureCompleted)
        ) {
          featureId = null;
          if (on) safely(() => audio.startMusic("music-main-loop-v2"));
        }
      }
    } else if (event.type === "bonus-phase") {
      if (event.phase === "started") {
        if (event.entryId <= lastBonusId) return;
        lastBonusId = event.entryId;
        bonusId = event.entryId;
        bonusCompleted = false;
        bonusPicks.clear();
        if (on && featureId === null)
          safely(() => audio.startMusic("music-main-loop-v2"));
      } else if (event.entryId === bonusId) {
        if (event.phase === "completed" && !bonusCompleted) {
          bonusCompleted = true;
          if (on) safely(() => audio.celebrate("feature_end"));
        } else if (event.phase === "ended" && bonusCompleted) {
          bonusId = null;
          if (on) safely(() => audio.play("ui-click"));
        }
      }
    } else if (event.type === "bonus-picked") {
      if (
        event.entryId !== bonusId ||
        bonusCompleted ||
        bonusPicks.has(event.index) ||
        !Number.isInteger(event.index) ||
        event.index < 0 ||
        event.index >= BONUS.rewards.length ||
        bonusPicks.size >= BONUS.selections
      )
        return;
      bonusPicks.add(event.index);
      if (on) safely(() => audio.play("ui-click"));
    } else if (event.type === "spin-started") {
      if (event.spinId <= lastSpinId) return;
      if (spinId !== null && audio) safely(() => audio.stopSpin());
      clearSpin();
      lastSpinId = event.spinId;
      spinId = event.spinId;
      if (on) {
        if (event.manual) safely(() => audio.play("ui-click"));
        safely(() => audio.startSpin());
      }
    } else if (event.type === "reel-stopped") {
      if (
        spinId !== event.spinId ||
        stopped.has(event.index) ||
        !Number.isInteger(event.index) ||
        event.index < 0 ||
        event.index > 4
      )
        return;
      stopped.add(event.index);
      unrevealedReels.add(event.index);
      // The stop cue plays only if decoded: a download never holds up a landing.
      if (
        event.source === "animation-finished" &&
        canPlayDecodedAudio() &&
        audio
      ) {
        safely(() => audio.stopReel(event.index));
        // One landing cue per special symbol per reel, however many land.
        if (ready && event.symbols.includes("wild"))
          safely(() => audio.play("wild-land"));
        if (ready && event.symbols.includes("scatter"))
          safely(() => audio.play("scatter-land"));
      }
    } else if (
      event.type === "round-settled" ||
      event.type === "spin-cancelled"
    ) {
      if (
        spinId !== event.spinId ||
        (event.type === "round-settled" && stopped.size !== 5)
      )
        return;
      if (event.type === "round-settled" && unrevealedReels.size > 0) {
        settlement ??= { event, following: [] };
        return;
      }
      clearSpin();
      if (audio) safely(() => audio.stopSpin());
      if (event.type === "round-settled" && on) {
        const kind = event.outcome.presentationId;
        if (kind === "winning") {
          // One result cue however many lines win; the longest match leads.
          const cue = event.outcome.wins.some((win) => win.count >= 4)
            ? "four_five_match"
            : "three_match";
          safely(() => audio.celebrate(cue));
          safely(() => audio.play("coins"));
        } else if (kind === "big-win") safely(() => audio.celebrate("big_win"));
        else if (kind === "bonus") safely(() => audio.celebrate("bonus"));
        else if (kind === "free-spins")
          safely(() => audio.celebrate("free_spins"));
        else if (event.outcome.totalWin === 0)
          safely(() => audio.play("round-complete"));
      }
    } else if (on) {
      safely(() => audio.play("ui-click"));
      if (event.type === "bet-changed")
        safely(() => audio.play(event.direction > 0 ? "bet-up" : "bet-down"));
    }
  }
  function clearGameplayState() {
    clearSpin();
    lastSpinId = 0;
    featureId = null;
    lastFeatureId = 0;
    featureCompleted = false;
    bonusId = null;
    lastBonusId = 0;
    bonusCompleted = false;
    bonusPicks.clear();
  }
  /** Forgets the round in play and its sounds, as when a practice table resets. */
  function resetGameplay() {
    clearGameplayState();
    const audio = adapter;
    if (audio)
      safely(() => {
        audio.clearGameplaySounds();
        if (playable()) return audio.startMusic("music-main-loop-v2");
      });
  }
  return {
    getSnapshot: () => state,
    getServerSnapshot: () => initialState,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    mount() {
      if (active) return;
      active = true;
      ++epoch;
      ready = false;
      unlocking = false;
      publish({
        enabled: savedPreference(),
        status: "preparing",
        error: undefined,
      });
      pendingPlayback = playbackAllowed && state.enabled;
      document.addEventListener("visibilitychange", onVisibility);
      listenForUnlock(pendingPlayback);
      prepare();
    },
    dispose() {
      active = false;
      ++epoch;
      ready = false;
      unlocking = false;
      clips = undefined;
      prefetchRequested = false;
      pendingPlayback = false;
      clearGameplayState();
      document.removeEventListener("visibilitychange", onVisibility);
      listenForUnlock(false);
      removeContextListener?.();
      removeContextListener = undefined;
      const previous = adapter;
      adapter = undefined;
      if (previous) safely(() => previous.destroy());
    },
    toggleFromGesture,
    /** Before the first Play, fetches the cues the first moments need. */
    prefetchEssential() {
      if (!active || !state.enabled || playbackAllowed || prefetchRequested)
        return;
      prefetchRequested = true;
      safely(() => adapter?.prefetch(essentialAudioIds));
    },
    /** The welcome screen's Play: playback may start from this gesture. */
    startFromGesture() {
      playbackAllowed = true;
      attemptPlayback(true);
    },
    handleEvent,
    revealReels,
    resetGameplay,
  };
}

export type GameAudio = ReturnType<typeof createGameAudio>;
