"use client";
// Sprint Royale's panel (slots-demo's SlotGame on the panel contract): the
// welcome screen, the stadium, the 1712×912 stage scaled to fit, Lina and
// Hanea, the cabinet and its console, the features, the dialogs, the
// tutorial and the mock chat. The server deals every spin and pays it; the
// panel animates what it is shown and tells the server when the reels have
// landed (settle). The tutorial and the development testing tool play on a
// practice table in the browser instead (sandbox.ts), with practice chips.
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { PanelAssets, PanelProps } from "@game-demos/shared/panel";
import { ART, SOUNDS } from "../assets/files";
import { OPENING_REELS, RULES } from "../rules/config";
import type { SlotsView } from "../rules/view";
import { createGameAudio } from "./audio/game-audio";
import type { AudioId } from "./audio/adapter";
import type { Atlases } from "./characters/atlas";
import { CharacterDisplay } from "./characters/CharacterDisplay";
import { TracksideChat } from "./chat/TracksideChat";
import { developmentTools } from "./config";
import { GameControls, GameHeader, StatusReadout } from "./Controls";
import { DeveloperTools } from "./Dev";
import { CabinetWinOverlay } from "./Effects";
import { createFirstScreenFiles, useFirstScreen } from "./entry";
import { BonusFeature, FreeSpinsStatus } from "./Features";
import { loadAtlases, loadChatFonts } from "./files";
import { box, layout, stage, uiScale } from "./layout";
import { presentationOverlays, type Presentation } from "./presentations";
import { useSandbox } from "./sandbox";
import {
  Art,
  GameSession,
  UiImage,
  useGameSession,
  type Session,
} from "./session";
import { cssArt, scaleSprite, ui } from "./sprites";
import { ReelPresentation, usePresentationTransition } from "./States";
import { TutorialCoach } from "./Tutorial";
import { WelcomeScreen } from "./Welcome";
import "./sprint-royale.css";

const noAtlases: Atlases = {};

/** The cabinet, its reels and the state over them. */
function SlotMachine({ presentation }: { presentation: Presentation }) {
  const transition = usePresentationTransition(presentation);
  const { state } = useGameSession();
  const outcome = state.outcome?.presentationId;
  // From the payment through the exit back to Base.
  const showOverlay =
    !state.spin &&
    state.reelSpinId !== null &&
    (outcome === "winning" || outcome === "big-win") &&
    (presentation.id === outcome ||
      (presentation.id === "base" &&
        transition.phase === "exit" &&
        transition.current.id === outcome));
  return (
    <>
      <ReelPresentation presentation={presentation} transition={transition} />
      <div className="pointer-events-none" style={box(layout.cabinet, 20)}>
        <UiImage sprite={scaleSprite(ui.reels.cabinet, uiScale)} />
        {showOverlay ? (
          <CabinetWinOverlay
            key={`${state.reelSpinId}:${outcome}`}
            kind={outcome}
          />
        ) : null}
      </div>
      <StatusReadout />
    </>
  );
}

/** One session's stage: remounted when the session changes. */
function SessionStage() {
  const { presentation, state, entered } = useGameSession();
  // An open Sprint Finish leads the characters, then the result on show,
  // then the Free Spins still running.
  const characterState = state.bonus
    ? "bonus"
    : presentation.id !== "base"
      ? presentation.id
      : state.freeSpins
        ? "free-spins"
        : "base";
  return (
    <>
      <GameHeader />
      <CharacterDisplay
        character="lina"
        figure={layout.lina}
        plinth={layout.linaPlinth}
        presentationId={characterState}
        entered={entered}
      />
      <CharacterDisplay
        character="hanea"
        figure={layout.hanea}
        plinth={layout.haneaPlinth}
        presentationId={characterState}
        entered={entered}
      />
      <SlotMachine presentation={presentation} />
      <FreeSpinsStatus />
      <BonusFeature />
      <GameControls />
    </>
  );
}

function GameStage({ sessionKey }: { sessionKey: number }) {
  const canvas = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = canvas.current;
    const visibility = () =>
      node?.toggleAttribute("data-motion-paused", document.hidden);
    visibility();
    document.addEventListener("visibilitychange", visibility);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      node?.removeAttribute("data-motion-paused");
    };
  }, []);
  return (
    <div
      ref={canvas}
      className="game-canvas"
      style={
        {
          width: stage.width,
          height: stage.height,
          "--game-stage-height": `${stage.height}px`,
          // The tutorial narrows the stage to make room for its card.
          "--game-stage-scale": `min(var(--tutorial-stage-width, 100cqw) / ${stage.width}px, 100cqh / var(--game-stage-height))`,
          transform: "translate(-50%, -50%) scale(var(--game-stage-scale))",
        } as CSSProperties
      }
    >
      <SessionStage key={sessionKey} />
      <TutorialCoach />
      <TracksideChat
        launcherRect={{
          x: layout.console.x - 12,
          y: layout.paytable.y + 8,
          width: 64,
          height: 66,
        }}
      />
    </div>
  );
}

/** A sound cue's file once the host has loaded it, else null. */
function soundFile(assets: PanelAssets, cue: string): string | null {
  const key = SOUNDS[cue];
  return key ? assets.file(key) : null;
}

/**
 * A sound cue's bytes once the host has loaded its file. Cues without a file,
 * or that can't load, reject: the audio carries on without them.
 */
function useSoundSource(assets: PanelAssets) {
  const latest = useRef(assets);
  const waiting = useRef(new Map<string, ((url: string | null) => void)[]>());
  useEffect(() => {
    latest.current = assets;
    for (const [cue, resolvers] of waiting.current) {
      const url = soundFile(assets, cue);
      if (url === null && assets.problem === null) continue;
      waiting.current.delete(cue);
      for (const resolve of resolvers) resolve(url);
    }
  });
  const [source] = useState(
    () =>
      async (cue: AudioId): Promise<ArrayBuffer> => {
        let url = soundFile(latest.current, cue);
        if (url === null && latest.current.problem === null)
          url = await new Promise<string | null>((resolve) => {
            const resolvers = waiting.current.get(cue) ?? [];
            resolvers.push(resolve);
            waiting.current.set(cue, resolvers);
          });
        if (url === null) throw new Error(`No file for the sound ${cue}`);
        const response = await fetch(url);
        if (!response.ok) throw new Error(`The sound ${cue} didn't load`);
        return response.arrayBuffer();
      }
  );
  return source;
}

/** Loads something once from the first `assets` the panel is given. */
function useLoaded<T>(
  load: (assets: PanelAssets) => Promise<T>,
  assets: PanelAssets,
  initial: T
) {
  const first = useRef(assets);
  const [value, setValue] = useState(initial);
  useEffect(() => {
    let current = true;
    void load(first.current).then((loaded) => {
      if (current) setValue(loaded);
    });
    return () => {
      current = false;
    };
  }, [load]);
  return value;
}

export function SprintRoyalePanel({
  view,
  balance,
  act,
  error,
  t,
  assets,
}: PanelProps<SlotsView>) {
  const source = useSoundSource(assets);
  // Sound waits for Play: a click lets the browser start it.
  const [audio] = useState(() =>
    createGameAudio(source, { deferPlayback: true })
  );
  const seated = view.yourSeat !== -1;
  const sandbox = useSandbox({
    audio,
    t,
    seated,
    developmentTools,
  });
  const { normal, controller, state, winEvent, symbolBurst } = sandbox;
  const audioState = useSyncExternalStore(
    audio.subscribe,
    audio.getSnapshot,
    audio.getServerSnapshot
  );
  const atlases = useLoaded(loadAtlases, assets, noAtlases);
  const [portal, setPortal] = useState<HTMLElement | null>(null);

  // The real table: its controller follows the host's view and sends the
  // player's actions, whatever session is on show.
  useEffect(() => {
    normal.controller.mount();
    audio.mount();
    return () => {
      audio.dispose();
      normal.controller.dispose();
    };
  }, [normal, audio]);
  useEffect(() => {
    normal.controller.connect({ act, t });
  }, [normal, act, t]);
  useEffect(() => {
    normal.controller.sync(view, balance);
  }, [normal, view, balance]);
  useEffect(() => {
    void loadChatFonts(assets);
    // Once: the fonts are the same for every skin.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the first assets are enough: fonts don't change with the skin
  }, []);

  // A seat is taken as soon as there is one: the slot machine is the seat.
  // A refused sit is shown with its reason and asked again only on a click.
  const asked = useRef(-1);
  useEffect(() => {
    if (view.yourSeat !== -1 || view.freeSeat === -1) return;
    if (asked.current === view.freeSeat) return;
    asked.current = view.freeSeat;
    void act({ type: "sit", seat: view.freeSeat });
  }, [act, view.yourSeat, view.freeSeat]);
  const sitAgain = () => {
    asked.current = view.freeSeat;
    void act({ type: "sit", seat: view.freeSeat });
  };

  const reels = state.reels.length ? state.reels : OPENING_REELS;
  const presentation = useMemo<Presentation>(() => {
    const id = state.presentationId;
    const base = id === "base";
    const common = {
      id,
      reels,
      win: state.win,
      highlights: base ? [] : (state.outcome?.highlights ?? []),
      winningLines: base ? [] : (state.outcome?.wins ?? []),
    };
    const overlay = presentationOverlays[id];
    return overlay === "free-spins"
      ? {
          ...common,
          overlay,
          freeSpins: state.outcome?.freeSpinCount ?? RULES.freeSpinCount,
        }
      : { ...common, overlay };
  }, [state.presentationId, reels, state.win, state.outcome]);

  const fileOf = useCallback(
    (name: string): string | null => {
      const key = ART[name];
      return key ? assets.file(key) : null;
    },
    [assets]
  );
  // The way in: the stage is prepared behind the welcome screen, from the
  // page's load or Play, whichever comes first.
  const [firstScreen] = useState(createFirstScreenFiles);
  const art = useCallback(
    (name: string): string | null => {
      firstScreen.record(name);
      return fileOf(name);
    },
    [firstScreen, fileOf]
  );
  const [preparing, setPreparing] = useState(false);
  const [playRequested, setPlayRequested] = useState(false);
  const stageRoot = useRef<HTMLDivElement>(null);
  const { progress, attempt, retry } = useFirstScreen({
    stage: stageRoot,
    preparing,
    files: firstScreen,
    art: fileOf,
    problem: assets.problem,
  });
  const entered = playRequested && progress.status === "ready";
  const entry = entered
    ? "game"
    : !playRequested
      ? "welcome"
      : progress.status === "error"
        ? "error"
        : "loading";
  useEffect(() => {
    const prepare = () => setPreparing(true);
    // The welcome screen's own artwork first; an early Play starts at once.
    if (document.readyState === "complete") {
      const frame = requestAnimationFrame(prepare);
      return () => cancelAnimationFrame(frame);
    }
    window.addEventListener("load", prepare, { once: true });
    return () => window.removeEventListener("load", prepare);
  }, []);
  useEffect(() => {
    if (progress.status === "ready") audio.prefetchEssential();
  }, [audio, progress.status]);
  function enterGame() {
    if (playRequested) return;
    audio.startFromGesture();
    setPlayRequested(true);
    setPreparing(true);
  }

  const url = useCallback((key: string) => assets.url(key), [assets]);
  // Sprites the stylesheets draw as backgrounds, as var(--sr-<slot>).
  const effectArt = Object.fromEntries(
    cssArt.map((name) => {
      const file = fileOf(name);
      return [`--sr-${name}`, file ? `url("${file}")` : "none"];
    })
  ) as CSSProperties;

  const session: Session = {
    state,
    actions: controller,
    audio,
    audioState,
    presentation,
    t,
    art,
    url,
    symbolBurst,
    winEvent,
    atlases,
    portal,
    entered,
    tutorial: sandbox.tutorial,
    testingTool: sandbox.testingTool,
    reportVisualReady: sandbox.reportVisualReady,
    reportReelReveal: sandbox.reportReelReveal,
  };

  return (
    <GameSession.Provider value={session}>
      <div
        ref={setPortal}
        className="sprint-royale bg-(color:--game-navy) relative h-dvh min-h-[20rem] w-full overflow-hidden"
        data-testid="sprint-royale.panel"
        data-entry={entry}
        style={effectArt}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
        >
          <Art
            slot={ui.stadium.slot}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        </div>
        {preparing ? (
          <div
            key={attempt}
            ref={stageRoot}
            className="game-viewport sprint-entry-game"
            inert={!entered}
            aria-hidden={!entered}
          >
            <GameStage sessionKey={sandbox.sessionKey} />
          </div>
        ) : null}
        {!entered ? (
          <WelcomeScreen
            onPlay={enterGame}
            onRetry={retry}
            loading={playRequested ? progress : null}
          />
        ) : null}
        {!seated ? (
          <div className="bg-(color:--game-navy)/80 text-(color:--game-cream) absolute inset-0 z-[60] flex flex-col items-center justify-center gap-4 text-lg font-bold tracking-wider">
            {error && view.freeSeat !== -1 ? (
              <>
                <p role="alert" data-testid="sprint-royale.error">
                  {error}
                </p>
                <button
                  type="button"
                  onClick={sitAgain}
                  className="border-(color:--game-cream) rounded border-2 px-5 py-2"
                >
                  {t("sprint-royale.seat.take")}
                </button>
              </>
            ) : (
              <p role="status">
                {t(
                  view.freeSeat === -1
                    ? "sprint-royale.seat.full"
                    : "sprint-royale.seat.joining"
                )}
              </p>
            )}
          </div>
        ) : error ? (
          <p
            role="alert"
            data-testid="sprint-royale.error"
            className="bg-(color:--game-navy)/90 text-(color:--game-cream) pointer-events-none absolute left-1/2 top-3 z-[55] -translate-x-1/2 rounded px-4 py-2 text-sm font-bold"
          >
            {error}
          </p>
        ) : null}
        {developmentTools && entered ? <DeveloperTools /> : null}
      </div>
    </GameSession.Provider>
  );
}
