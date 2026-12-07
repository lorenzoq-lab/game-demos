"use client";
// Lina and Hanea beside the cabinet: the flat portrait, with the sprite-sheet
// animation drawn over it on a canvas (slots-demo's character display). In
// the base game they animate only after a spell of inactivity; a win or a
// feature plays its sequence twice. Development builds can switch to the CSS
// body-dip animation or a static portrait.
import {
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type RefObject,
} from "react";
import { PRESENTATION_IDS, type PresentationId } from "../../rules/slots";
import {
  characterIds,
  characterMotion,
  characterMotionVariation,
  characterPlayback,
  developmentPreview,
  type CharacterId,
  type CharacterMotionSequence,
} from "../config";
import { box, type Rect } from "../layout";
import { useGameSession, UiImage } from "../session";
import { ui } from "../sprites";
import {
  characterAnimation,
  characterFrameAtTime,
  sheetSlot,
  type CharacterAnimation,
} from "./atlas";

export type CharacterAnimationMode = "sprite-sheet" | "css" | "static";

// The development setting, shared by both portraits and the preview's select.
let mode: CharacterAnimationMode = "sprite-sheet";
const modeListeners = new Set<() => void>();
const subscribeMode = (listener: () => void) => {
  modeListeners.add(listener);
  return () => {
    modeListeners.delete(listener);
  };
};
const modeSnapshot = (): CharacterAnimationMode =>
  developmentPreview ? mode : "sprite-sheet";
const spriteSheet = (): CharacterAnimationMode => "sprite-sheet";

export function setCharacterAnimationMode(value: CharacterAnimationMode) {
  if (!developmentPreview) return;
  mode = value;
  modeListeners.forEach((listener) => listener());
}

export const useCharacterAnimationMode = () =>
  useSyncExternalStore(subscribeMode, modeSnapshot, spriteSheet);

const images = new Map<string, Promise<HTMLImageElement>>();

/** Decodes a sheet once and keeps it: no decoding during playback. */
function loadSheet(src: string): Promise<HTMLImageElement> {
  const existing = images.get(src);
  if (existing) return existing;
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      image.decode().then(() => resolve(image), reject);
    };
    image.onerror = () =>
      reject(new Error(`Character artwork could not load: ${src}`));
    image.src = src;
  }).catch((error: unknown) => {
    images.delete(src);
    throw error;
  });
  images.set(src, promise);
  return promise;
}

const noSubscription = () => () => {};
const notIdle = () => false;

function useCharacterInactivity(enabled: boolean): boolean {
  const { actions } = useGameSession();
  const { activity } = actions;
  return useSyncExternalStore(
    enabled ? activity.subscribe : noSubscription,
    enabled ? activity.snapshot : notIdle,
    notIdle
  );
}

function useCharacterSprite(
  animation: CharacterAnimation | null,
  sheet: string | null,
  enabled: boolean,
  cycles: number | undefined,
  preload: readonly string[],
  /** The portrait under the canvas, hidden while the canvas draws. */
  portrait: string | null
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fallbackRef = useRef<HTMLImageElement>(null);
  const preloads = preload.join("\n");

  useLayoutEffect(() => {
    for (const src of preloads.split("\n"))
      if (src) void loadSheet(src).catch(() => {});
  }, [preloads]);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const fallback = fallbackRef.current;
    if (!canvas) return;
    const showFallback = (visible: boolean) => {
      if (fallback) fallback.style.visibility = visible ? "visible" : "hidden";
    };
    canvas.style.visibility = "hidden";
    showFallback(true);
    canvas.dataset.playback = "stopped";
    canvas.dataset.completedCycles = "0";
    delete canvas.dataset.frame;
    if (!enabled || !animation || !sheet) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false;
    let request: number | undefined;
    let lastTime: number | undefined;
    let elapsed = 0;
    let displayed = -1;
    let image: HTMLImageElement | undefined;
    let completed = false;

    function draw(index: number) {
      if (!context || !canvas || !image || !animation || index === displayed)
        return;
      const { frame, spriteSourceSize } = animation.frames[index]!;
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(
        image,
        frame.x,
        frame.y,
        frame.w,
        frame.h,
        spriteSourceSize.x,
        spriteSourceSize.y,
        spriteSourceSize.w,
        spriteSourceSize.h
      );
      canvas.dataset.frame = animation.frameNames[index];
      displayed = index;
    }
    function tick(now: number) {
      if (disposed || !animation) return;
      if (lastTime !== undefined) elapsed += now - lastTime;
      lastTime = now;
      const completedCycles = Math.floor(elapsed / animation.duration);
      const cycleCount = String(
        cycles === undefined
          ? completedCycles
          : Math.min(cycles, completedCycles)
      );
      if (canvas && canvas.dataset.completedCycles !== cycleCount)
        canvas.dataset.completedCycles = cycleCount;
      if (cycles !== undefined && completedCycles >= cycles) {
        completed = true;
        draw(animation.frames.length - 1);
        if (canvas) canvas.dataset.playback = "completed";
        request = undefined;
        return;
      }
      draw(characterFrameAtTime(animation, elapsed));
      request = requestAnimationFrame(tick);
    }
    function updatePlayback() {
      if (request !== undefined) cancelAnimationFrame(request);
      request = undefined;
      lastTime = undefined;
      if (!canvas || !image || disposed) return;
      if (completed) {
        canvas.dataset.playback = "completed";
        return;
      }
      if (preference.matches) draw(0);
      canvas.dataset.playback = preference.matches
        ? "reduced-motion"
        : document.hidden
          ? "paused"
          : "playing";
      if (!document.hidden && !preference.matches) {
        lastTime = performance.now();
        request = requestAnimationFrame(tick);
      }
    }

    // An earlier state's late image can never revive it.
    void loadSheet(sheet)
      .then((loaded) => {
        if (disposed) return;
        image = loaded;
        draw(0);
        canvas.style.visibility = "visible";
        showFallback(false);
        updatePlayback();
      })
      .catch((error: unknown) => {
        if (!disposed)
          console.warn("Using the static character artwork.", error);
      });
    document.addEventListener("visibilitychange", updatePlayback);
    preference.addEventListener("change", updatePlayback);
    return () => {
      disposed = true;
      if (request !== undefined) cancelAnimationFrame(request);
      document.removeEventListener("visibilitychange", updatePlayback);
      preference.removeEventListener("change", updatePlayback);
      canvas.style.visibility = "hidden";
      showFallback(true);
      canvas.dataset.playback = "stopped";
    };
  }, [animation, sheet, enabled, cycles, portrait]);
  return { canvasRef, fallbackRef };
}

/** CSS transforms through the Web Animations API, for the CSS mode. */
function useCharacterMotion(
  imageRef: RefObject<HTMLImageElement | null>,
  character: CharacterId,
  state: PresentationId,
  enabled: boolean,
  maximumTravel: number,
  portrait: string | null
) {
  useLayoutEffect(() => {
    const image = imageRef.current;
    if (!image) return;
    image.style.transform = "none";
    if (!enabled) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const variation = characterMotionVariation[character];
    let animation: Animation | undefined;
    let disposed = false;

    function play(sequence: CharacterMotionSequence, entrance: boolean) {
      if (!image || disposed || preference.matches) return;
      const current = image.animate(
        sequence.beats.map(([offset, dip]) => ({
          offset,
          transform: `translateY(${Math.min(maximumTravel, dip * variation.amplitude)}px)`,
          easing: "cubic-bezier(0.37, 0, 0.63, 1)",
        })),
        {
          id: `character:${character}:${state}:${entrance ? "entrance" : "loop"}`,
          duration: sequence.duration * variation.pace,
          iterations: entrance ? 1 : Infinity,
          delay: entrance ? variation.delay : 0,
          fill: "both",
        }
      );
      animation = current;
      if (document.hidden) current.pause();
      if (entrance)
        current.onfinish = () => {
          if (disposed || animation !== current) return;
          current.onfinish = null;
          current.cancel();
          play(characterMotion[state].loop, false);
        };
    }
    function stop() {
      if (animation) {
        animation.onfinish = null;
        animation.cancel();
        animation = undefined;
      }
    }
    function onPreference() {
      stop();
      if (image) image.style.transform = "none";
      if (!preference.matches) play(characterMotion[state].entrance, true);
    }
    function onVisibility() {
      if (document.hidden) animation?.pause();
      else if (!preference.matches) animation?.play();
    }
    play(characterMotion[state].entrance, true);
    document.addEventListener("visibilitychange", onVisibility);
    preference.addEventListener("change", onPreference);
    return () => {
      disposed = true;
      stop();
      image.style.transform = "none";
      document.removeEventListener("visibilitychange", onVisibility);
      preference.removeEventListener("change", onPreference);
    };
  }, [imageRef, character, state, enabled, maximumTravel, portrait]);
}

type CharacterDisplayProps = {
  character: CharacterId;
  figure: Rect;
  plinth: Rect;
  presentationId: PresentationId;
};

export function CharacterDisplay({
  character,
  figure,
  plinth,
  presentationId,
}: CharacterDisplayProps) {
  const { atlases, art, t } = useGameSession();
  const animationMode = useCharacterAnimationMode();
  const spriteMode = animationMode === "sprite-sheet";
  const idle = useCharacterInactivity(spriteMode && presentationId === "base");
  const animation = useMemo(
    () => characterAnimation(atlases, character, presentationId),
    [atlases, character, presentationId]
  );
  const sheet = art(sheetSlot(character, presentationId));
  const preload = spriteMode
    ? characterIds.flatMap((id) =>
        PRESENTATION_IDS.map((state) => art(sheetSlot(id, state)) ?? "")
      )
    : [];
  const portrait = art(`character-${character}`);
  const { canvasRef, fallbackRef } = useCharacterSprite(
    animation,
    sheet,
    spriteMode && (presentationId !== "base" || idle),
    presentationId === "base"
      ? undefined
      : characterPlayback.eventAnimationCycles,
    preload,
    portrait
  );
  const maximumTravel = Math.max(
    0,
    Math.min(plinth.height / 2 - 2, figure.height * 0.04)
  );
  useCharacterMotion(
    fallbackRef,
    character,
    presentationId,
    animationMode === "css",
    maximumTravel,
    portrait
  );
  const size = animation?.size ?? { w: figure.width, h: figure.height };

  return (
    <>
      <div className="pointer-events-none" style={box(plinth, 11)}>
        <UiImage
          sprite={{
            slot: ui.panels.plinth.slot,
            width: plinth.width,
            height: plinth.height,
          }}
        />
      </div>
      <figure
        className="pointer-events-none m-0"
        style={box(figure, 10)}
        data-character={character}
        data-animation-mode={animationMode}
      >
        {portrait ? (
          // The host's cached blob URL: next/image has nothing to optimise.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            ref={fallbackRef}
            src={portrait}
            alt={t(`sprint-royale.character.${character}`)}
            width={figure.width}
            height={figure.height}
            draggable={false}
            style={{
              display: "block",
              width: figure.width,
              height: figure.height,
              maxWidth: "none",
            }}
          />
        ) : null}
        <canvas
          ref={canvasRef}
          width={size.w}
          height={size.h}
          aria-hidden="true"
          style={{
            position: "absolute",
            left: "50%",
            bottom: 0,
            width: (figure.height * size.w) / size.h,
            height: figure.height,
            maxWidth: "none",
            transform: "translateX(-50%)",
            visibility: "hidden",
          }}
        />
      </figure>
    </>
  );
}
