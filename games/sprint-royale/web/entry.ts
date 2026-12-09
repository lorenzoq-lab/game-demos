"use client";
// The way in (slots-demo's welcome screen and its artwork readiness): the
// stage is prepared out of sight while the welcome screen shows, and the
// game opens on Play once the first screen's pictures are loaded and
// decoded, so it never opens half drawn.
import {
  useEffect,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";

const artworkTimeoutMs = 15_000;

export type EntryProgress = {
  loaded: number;
  total: number;
  status: "loading" | "ready" | "error";
};

async function decodeArtwork(image: HTMLImageElement, signal: AbortSignal) {
  while (!signal.aborted) {
    // A lazy image may not have chosen its URL yet, even once eager.
    if (!image.complete || !image.currentSrc) {
      await new Promise<void>((resolve, reject) => {
        const fail = () => reject(new Error(`Could not load ${image.src}`));
        image.addEventListener("load", () => resolve(), { once: true, signal });
        image.addEventListener("error", fail, { once: true, signal });
        signal.addEventListener("abort", fail, { once: true });
      });
    }
    if (!image.naturalWidth) throw new Error(`Could not load ${image.src}`);
    const src = image.currentSrc;
    try {
      await image.decode();
    } catch (error) {
      // A control's face can change while it decodes.
      if (image.complete && image.currentSrc === src) throw error;
      continue;
    }
    if (image.complete && image.currentSrc === src) return;
  }
}

/**
 * The files the first screen asks for, by sprite slot: the panel's `art`
 * lookup records each slot it is asked for while the stage is prepared.
 * Character sheets are left out: their portraits stand in until they load.
 */
export function createFirstScreenFiles() {
  const slots = new Set<string>();
  let list: readonly string[] = [];
  const listeners = new Set<() => void>();
  let notifying = false;
  return {
    /** Called while rendering: listeners hear of new slots afterwards. */
    record(slot: string) {
      if (slot.startsWith("sheet-") || slots.has(slot)) return;
      slots.add(slot);
      if (notifying) return;
      notifying = true;
      queueMicrotask(() => {
        notifying = false;
        list = [...slots];
        for (const listener of listeners) listener();
      });
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    slots: (): readonly string[] => list,
  };
}
export type FirstScreenFiles = ReturnType<typeof createFirstScreenFiles>;

/**
 * Whether the prepared stage is ready to show: every file it asked for has
 * arrived from the host (`art` gives its URL), then every picture in it has
 * decoded. An asset problem or a 15-second wait is an error; `retry` starts
 * again.
 */
export function useFirstScreen({
  stage,
  preparing,
  files,
  art,
  problem,
}: {
  stage: RefObject<HTMLElement | null>;
  preparing: boolean;
  files: FirstScreenFiles;
  art: (slot: string) => string | null;
  problem: string | null;
}) {
  const [attempt, setAttempt] = useState(0);
  const [decoded, setDecoded] = useState(-1);
  const [failed, setFailed] = useState(-1);
  const slots = useSyncExternalStore(files.subscribe, files.slots, files.slots);
  const total = slots.length;
  const loaded = slots.filter((slot) => art(slot) !== null).length;
  const filesReady = preparing && total > 0 && loaded === total;

  useEffect(() => {
    if (!preparing || decoded === attempt) return;
    const timer = setTimeout(() => setFailed(attempt), artworkTimeoutMs);
    return () => clearTimeout(timer);
  }, [preparing, attempt, decoded]);

  useEffect(() => {
    const root = stage.current;
    if (!filesReady || !root) return;
    const images = new Map<string, HTMLImageElement>();
    for (const image of root.querySelectorAll("img")) {
      // Alternate button faces load as usual without holding up the stage.
      if (
        getComputedStyle(image).opacity === "0" &&
        !image.hasAttribute("data-state-layer")
      )
        continue;
      image.loading = "eager";
      images.set(`${image.srcset || image.src} ${image.sizes}`, image);
    }
    const controller = new AbortController();
    const run = attempt;
    void Promise.all(
      [...images.values()].map((image) =>
        decodeArtwork(image, controller.signal)
      )
    ).then(
      () => setDecoded(run),
      () => {
        if (!controller.signal.aborted) setFailed(run);
      }
    );
    return () => controller.abort();
  }, [filesReady, attempt, stage]);

  // Once open, the game stays open: a later problem or the timer can't
  // send the player back to the welcome screen.
  const status: EntryProgress["status"] =
    decoded === attempt
      ? "ready"
      : problem !== null || failed === attempt
        ? "error"
        : "loading";
  return {
    progress: { loaded, total, status } satisfies EntryProgress,
    /** Changes on each retry: key the prepared stage on it. */
    attempt,
    retry() {
      setAttempt((previous) => previous + 1);
    },
  };
}
