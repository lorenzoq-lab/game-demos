"use client";
// Sprint Royale's panel (slots-demo's SlotGame on the panel contract): the
// stadium, the 1712×912 stage scaled to fit, Lina and Hanea, the cabinet and
// its console, the features, the dialogs and the mock chat. The server deals
// every spin and pays it; the panel animates what it is shown and tells the
// server when the reels have landed (settle).
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { PanelAssets, PanelProps } from "@game-demos/shared/panel";
import { ART, SOUNDS } from "../assets/files";
import { OPENING_REELS } from "../rules/config";
import type { SlotsView } from "../rules/view";
import { createGameAudio } from "./audio/game-audio";
import type { AudioId } from "./audio/adapter";
import type { Atlases } from "./characters/atlas";
import { CharacterDisplay } from "./characters/CharacterDisplay";
import { TracksideChat } from "./chat/TracksideChat";
import { developmentPreview } from "./config";
import { GameControls, GameHeader, StatusReadout } from "./Controls";
import { createSlotGameController } from "./controller";
import { StateSelector } from "./Dev";
import { BonusFeature, FreeSpinsStatus } from "./Features";
import { loadAtlases, loadChatFonts } from "./files";
import { box, layout, stage, uiScale } from "./layout";
import {
  getPresentation,
  isPresentationId,
  type Presentation,
} from "./presentations";
import {
  Art,
  GameSession,
  UiImage,
  useGameSession,
  type Session,
} from "./session";
import { scaleSprite, ui } from "./sprites";
import { ReelPresentation } from "./States";
import "./sprint-royale.css";

const noAtlases: Atlases = {};

/** The cabinet, its reels and the state over them. */
function SlotMachine({ presentation }: { presentation: Presentation }) {
  return (
    <>
      <ReelPresentation presentation={presentation} />
      <div className="pointer-events-none" style={box(layout.cabinet, 20)}>
        <UiImage sprite={scaleSprite(ui.reels.cabinet, uiScale)} />
      </div>
      <StatusReadout />
    </>
  );
}

function GameStage() {
  const { presentation } = useGameSession();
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
      style={{
        width: stage.width,
        height: stage.height,
        transform: `translate(-50%, -50%) scale(min(100cqw / ${stage.width}px, 100cqh / ${stage.height}px))`,
      }}
    >
      <GameHeader />
      <CharacterDisplay
        character="lina"
        figure={layout.lina}
        plinth={layout.linaPlinth}
        presentationId={presentation.id}
      />
      <CharacterDisplay
        character="hanea"
        figure={layout.hanea}
        plinth={layout.haneaPlinth}
        presentationId={presentation.id}
      />
      <SlotMachine presentation={presentation} />
      <FreeSpinsStatus />
      <BonusFeature />
      <GameControls />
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
 * A sound cue's bytes once the host has loaded its file. Cues the skin leaves
 * out, or that can't load, reject: the audio carries on without them.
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

const previewFromUrl = () =>
  developmentPreview
    ? new URLSearchParams(window.location.search).get("state")
    : null;

export function SprintRoyalePanel({
  view,
  balance,
  act,
  error,
  t,
  assets,
}: PanelProps<SlotsView>) {
  const source = useSoundSource(assets);
  const [{ controller, audio }] = useState(() => {
    const audio = createGameAudio(source);
    const controller = createSlotGameController({
      onEvent: (event) => audio.handleEvent(event),
    });
    return { controller, audio };
  });
  const state = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getSnapshot
  );
  const audioState = useSyncExternalStore(
    audio.subscribe,
    audio.getSnapshot,
    audio.getServerSnapshot
  );
  const atlases = useLoaded(loadAtlases, assets, noAtlases);
  const [portal, setPortal] = useState<HTMLElement | null>(null);

  useEffect(() => {
    controller.mount();
    audio.mount();
    return () => {
      audio.dispose();
      controller.dispose();
    };
  }, [controller, audio]);
  useEffect(() => {
    controller.connect({ act, t });
  }, [controller, act, t]);
  useEffect(() => {
    controller.sync(view, balance);
  }, [controller, view, balance]);
  useEffect(() => {
    void loadChatFonts(assets);
    // Once: the fonts are the same for every skin.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    // Development builds only: ?state=<id> opens on a preview.
    const preview = previewFromUrl();
    if (isPresentationId(preview) && preview !== "base")
      controller.preview(preview);
  }, [controller]);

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
    if (state.preview !== null) return getPresentation(state.preview);
    const preset = getPresentation(state.presentationId);
    const base = state.presentationId === "base";
    const common = {
      reels,
      win: state.win,
      gameplay: true,
      highlights: base ? [] : (state.outcome?.highlights ?? []),
      winningLines: base ? [] : (state.outcome?.wins ?? []),
    };
    return preset.overlay === "free-spins"
      ? {
          ...preset,
          ...common,
          freeSpins: state.outcome?.freeSpinCount ?? preset.freeSpins,
        }
      : { ...preset, ...common };
  }, [state.preview, state.presentationId, reels, state.win, state.outcome]);

  const art = useCallback(
    (name: string): string | null => {
      const key = ART[name];
      return key ? assets.file(key) : null;
    },
    [assets]
  );

  const session: Session = {
    state,
    actions: controller,
    audio,
    audioState,
    presentation,
    t,
    art,
    atlases,
    portal,
  };
  const seated = view.yourSeat !== -1;

  return (
    <GameSession.Provider value={session}>
      <div
        ref={setPortal}
        className="sprint-royale bg-(color:--game-navy) relative h-[calc(100dvh-3.75rem)] min-h-[20rem] w-full overflow-hidden"
        data-testid="sprint-royale.panel"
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
        <div className="game-viewport">
          <GameStage />
        </div>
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
        {developmentPreview ? <StateSelector /> : null}
      </div>
    </GameSession.Provider>
  );
}
