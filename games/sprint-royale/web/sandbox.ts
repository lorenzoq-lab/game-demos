"use client";
// The panel's sessions: the real table, and the practice sessions that stand
// in for it (slots-demo's tutorial and testing tool sandboxes). Each session
// has its own controller and events; the audio is shared, and only the
// session on show plays it. A practice session runs on a practice table in
// the browser (practice.ts): the real table is never asked, and its
// controller waits, untouched, until the practice ends.
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { GameAudio } from "./audio/game-audio";
import {
  createSlotGameController,
  type SlotGameController,
  type SlotGameState,
} from "./controller";
import { createSymbolBurstEvents, createWinHighlightEvents } from "./events";
import { createPracticeTable, type PracticeTable } from "./practice";
import {
  demoScripts,
  demoShowcaseSteps,
  regularWinExamples,
  tutorialBet,
  tutorialBoards,
  tutorialSteps,
  type DemoScenario,
  type DemoStep,
  type RegularWinMatchCount,
} from "./scripts";
import type { Translate } from "./session";

export function createSession(
  audio: GameAudio,
  live: (controller: SlotGameController) => boolean
) {
  const symbolBursts = createSymbolBurstEvents();
  const winHighlights = createWinHighlightEvents();
  const controller: SlotGameController = createSlotGameController({
    awaitSymbolBursts: true,
    onEvent: (event) => {
      if (live(controller)) audio.handleEvent(event);
      winHighlights.handleEvent(event);
      symbolBursts.handleEvent(event, controller.getSnapshot().reels);
    },
  });
  return { controller, symbolBursts, winHighlights };
}
export type SessionParts = ReturnType<typeof createSession>;

/** Nothing in play: no spin, autoplay, feature or result on show. */
export function atRest(state: SlotGameState): boolean {
  return (
    state.status === "idle" &&
    state.spin === null &&
    !state.autoplay &&
    !state.autoplayStopping &&
    !state.freeSpins &&
    !state.bonus &&
    state.bonusQueue === 0 &&
    state.presentationId === "base"
  );
}

type Selection = { scenario: DemoScenario; index: number };
type Practice = { parts: SessionParts; table: PracticeTable; key: number };
type Demo = Practice & { kind: "demo"; selection: Selection | null };
type Tutorial = Practice & {
  kind: "tutorial";
  index: number;
  started: boolean;
  winMatchCount?: RegularWinMatchCount;
  skipping: boolean;
};
type Sandbox = Demo | Tutorial;

const stepFor = ({ scenario, index }: Selection): DemoStep =>
  scenario === "showcase" ? demoShowcaseSteps[index]! : scenario;

export type FreeSpinsSkip = "available" | "pending" | undefined;

const useStore = <T>(store: {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => T;
}) =>
  useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);

/**
 * `seated` is whether the real table's player has joined. Returns the real
 * table's session (`normal`), the session on show, its state and events, and
 * the tutorial's and testing tool's controls.
 */
export function useSandbox({
  audio,
  t,
  seated,
  developmentTools,
}: {
  audio: GameAudio;
  t: Translate;
  seated: boolean;
  developmentTools: boolean;
}) {
  const [sandbox, setSandbox] = useState<Sandbox | null>(null);
  const current = useRef<Sandbox | null>(null);
  // Only the session on show plays sound.
  const [{ normal, live, show }] = useState(() => {
    let onShow: SlotGameController | null = null;
    const live = (source: SlotGameController) =>
      source === (onShow ?? normal.controller);
    const normal = createSession(audio, live);
    return {
      normal,
      live,
      show: (next: SlotGameController | null) => {
        onShow = next;
      },
    };
  });
  const keys = useRef(0);
  const [readyController, setReadyController] =
    useState<SlotGameController | null>(null);
  const tRef = useRef(t);
  const parts = sandbox?.parts ?? normal;
  const { controller } = parts;
  const state = useStore(controller);
  const winEvent = useStore(parts.winHighlights);
  const symbolBurst = useStore(parts.symbolBursts);

  useEffect(() => {
    tRef.current = t;
    const active = current.current;
    if (active) active.parts.controller.connect({ act: active.table.act, t });
  }, [t]);
  // The practice ends with the panel.
  useEffect(
    () => () => {
      const active = current.current;
      active?.parts.controller.dispose();
      active?.table.close();
      current.current = null;
    },
    []
  );

  const reportVisualReady = useCallback(
    (source: SlotGameController, ready: boolean) => {
      setReadyController((previous) =>
        ready ? source : previous === source ? null : previous
      );
    },
    []
  );
  const reportReelReveal = useCallback(
    (source: SlotGameController, spinId: number, reels: readonly number[]) => {
      // A practice controller's spin ids repeat the real table's.
      if (source === (current.current?.parts ?? normal).controller)
        audio.revealReels(spinId, reels);
    },
    [audio, normal]
  );
  const ready = seated && readyController === controller && atRest(state);

  const update = useCallback(
    (next: Sandbox | null) => {
      current.current = next;
      show(next?.parts.controller ?? null);
      setSandbox(next);
    },
    [show]
  );
  function replace(next: Sandbox | null) {
    const previous = current.current;
    previous?.parts.controller.dispose();
    previous?.table.close();
    update(next);
    audio.resetGameplay();
    setReadyController(null);
  }
  /** A practice session, joined to its own practice table. */
  function practice(): Practice {
    const parts = createSession(audio, live);
    const table = createPracticeTable((view, balance) =>
      parts.controller.sync(view, balance)
    );
    parts.controller.mount();
    parts.controller.connect({ act: table.act, t: tRef.current });
    table.join();
    return { parts, table, key: ++keys.current };
  }

  // The real table's last round is over: on return, show it without
  // replaying its bursts or the win display's highlight.
  const [restored, setRestored] = useState<{
    winEvent: number;
    burst: typeof symbolBurst;
    consumed: typeof symbolBurst;
  } | null>(null);
  function exit(kind: Sandbox["kind"]) {
    if (current.current?.kind !== kind) return;
    const burst = normal.symbolBursts.getSnapshot();
    setRestored({
      winEvent: normal.winHighlights.getSnapshot(),
      burst,
      consumed: { ...burst, cells: [] },
    });
    replace(null);
  }

  // The testing tool (development builds only).
  const demo = sandbox?.kind === "demo" ? sandbox : null;
  const selection = demo?.selection ?? null;
  const status = !selection ? "idle" : ready ? "completed" : "running";
  const canNext =
    status === "completed" &&
    selection?.scenario === "showcase" &&
    selection.index + 1 < demoShowcaseSteps.length;
  function newDemo(): Demo {
    return { kind: "demo", selection: null, ...practice() };
  }
  function run(next: Selection) {
    const active = current.current;
    if (
      !developmentTools ||
      active?.kind === "tutorial" ||
      !ready ||
      (active?.parts ?? normal).controller !== controller
    )
      return;
    const session = active ?? newDemo();
    if (!active) replace(session);
    const script = demoScripts[stepFor(next)];
    session.table.load(script.boards);
    const actions = session.parts.controller;
    actions.editBet(String(script.bet));
    actions.commitBet();
    if (actions.spin()) update({ ...session, selection: next });
  }

  // The tutorial.
  const tutorial = sandbox?.kind === "tutorial" ? sandbox : null;
  const index = tutorial?.index ?? 0;
  const lesson = tutorialSteps[index]!;
  const lastLesson = index === tutorialSteps.length - 1;
  const betSet = state.bet === tutorialBet && state.betDraft === null;
  const canEnter = sandbox === null && ready;
  const canSpin = Boolean(
    tutorial && ready && !tutorial.started && tutorialBoards[lesson]
  );
  const canSelectWinExample = tutorial !== null && lesson === "win" && ready;
  const canNextLesson = Boolean(
    tutorial &&
    ready &&
    (lesson === "interface" ||
      lesson === "paylines" ||
      (lesson === "bet" ? betSet : tutorial.started))
  );
  const canBack = Boolean(
    tutorial && ready && (lesson === "paylines" || lesson === "bet")
  );
  const freeSpins = state.freeSpins;
  const freeSpinsSkip: FreeSpinsSkip =
    tutorial &&
    lesson === "free-spins" &&
    freeSpins &&
    freeSpins.phase !== "completed" &&
    freeSpins.played > 0
      ? tutorial.skipping
        ? "pending"
        : "available"
      : undefined;

  // A queued SKIP ends the Free Spins once the spin in play has landed and
  // been paid, before the next one starts; then the lesson moves on.
  useEffect(() => {
    const active = current.current;
    if (
      active?.kind !== "tutorial" ||
      !active.skipping ||
      state.status !== "idle" ||
      state.spin !== null
    )
      return;
    if (!state.freeSpins) {
      update({ ...active, skipping: false });
      return;
    }
    if (!active.table.endFreeSpins()) return;
    active.table.load([]);
    update({
      ...active,
      index: active.index + 1,
      started: false,
      skipping: false,
    });
  }, [state, update]);

  function beginTutorial() {
    if (!canEnter || current.current) return;
    replace({
      kind: "tutorial",
      index: 0,
      started: false,
      skipping: false,
      ...practice(),
    });
  }
  function selectWinExample(count: RegularWinMatchCount) {
    const active = current.current;
    if (active?.kind !== "tutorial" || !canSelectWinExample) return;
    active.table.load([regularWinExamples[count]]);
    if (active.parts.controller.spin())
      update({ ...active, started: true, winMatchCount: count });
  }
  function tutorialSpin() {
    const active = current.current;
    if (active?.kind !== "tutorial" || !canSpin) return;
    if (lesson === "win") {
      selectWinExample(3);
      return;
    }
    active.table.load(tutorialBoards[lesson]!);
    if (active.parts.controller.spin()) update({ ...active, started: true });
  }
  function nextLesson() {
    const active = current.current;
    if (active?.kind !== "tutorial" || !canNextLesson) return;
    if (lastLesson) exit("tutorial");
    else update({ ...active, index: active.index + 1, started: false });
  }
  function backLesson() {
    const active = current.current;
    if (active?.kind === "tutorial" && canBack)
      update({ ...active, index: active.index - 1 });
  }

  return {
    normal,
    controller,
    state,
    winEvent: winEvent - (sandbox ? 0 : (restored?.winEvent ?? 0)),
    symbolBurst:
      !sandbox && restored?.burst === symbolBurst
        ? restored.consumed
        : symbolBurst,
    /** Remounts the stage for each session. */
    sessionKey: sandbox?.key ?? 0,
    reportVisualReady,
    reportReelReveal,
    testingTool: {
      active: demo !== null,
      selection,
      status,
      ready: !tutorial && ready,
      canNext,
      start: (scenario: DemoScenario) => run({ scenario, index: 0 }),
      next: () => {
        if (canNext && selection)
          run({ ...selection, index: selection.index + 1 });
      },
      replay: () => {
        if (selection && status === "completed") run(selection);
      },
      reset: () => {
        if (current.current?.kind === "demo") replace(newDemo());
      },
      exit: () => exit("demo"),
    },
    tutorial: {
      active: tutorial !== null,
      index,
      lesson,
      started: tutorial?.started ?? false,
      canEnter,
      canEditBet: tutorial !== null && lesson === "bet",
      canSpin,
      canNext: canNextLesson,
      canBack,
      lastLesson,
      winMatchCount: tutorial?.winMatchCount,
      canSelectWinExample,
      selectWinExample,
      freeSpinsSkip,
      skipFreeSpins: () => {
        const active = current.current;
        if (active?.kind === "tutorial" && freeSpinsSkip === "available")
          update({ ...active, skipping: true });
      },
      begin: beginTutorial,
      exit: () => exit("tutorial"),
      spin: tutorialSpin,
      next: nextLesson,
      back: backLesson,
    },
  };
}
export type SandboxApi = ReturnType<typeof useSandbox>;
