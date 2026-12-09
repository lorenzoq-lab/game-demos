"use client";
// Lina and Hanea beside the cabinet: the flat portrait, with the sprite-sheet
// animation drawn over it on a canvas (slots-demo's character display). In
// the base game they animate only after a spell of inactivity; a win or a
// feature plays its sequence for as long as its presentation lasts.
import { useLayoutEffect, useMemo, useRef, useSyncExternalStore } from "react";
import type { PresentationId } from "../../rules/slots";
import { characterIds, type CharacterId } from "../config";
import { box, type Rect } from "../layout";
import { useGameSession, UiImage } from "../session";
import { ui } from "../sprites";
import {
  characterAnimation,
  characterFrameAtTime,
  characterSpriteLayout,
  sheetSlot,
  type CharacterAnimation,
} from "./atlas";

const images = new Map<string, Promise<HTMLImageElement>>();

/** Decodes a sheet once and keeps it: no decoding during playback. */
function loadSheet(
  src: string,
  priority: "auto" | "low" = "auto"
): Promise<HTMLImageElement> {
  const existing = images.get(src);
  if (existing) return existing;
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.fetchPriority = priority;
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

const preloadOrder: readonly PresentationId[] = [
  "base",
  "winning",
  "big-win",
  "free-spins",
  "bonus",
];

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
  preload: readonly string[],
  /** The portrait under the canvas, hidden while the canvas draws. */
  portrait: string | null
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fallbackRef = useRef<HTMLImageElement>(null);
  const preloads = preload.join("\n");

  useLayoutEffect(() => {
    for (const src of preloads.split("\n"))
      if (src) void loadSheet(src, "low").catch(() => {});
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
      const cycleCount = String(Math.floor(elapsed / animation.duration));
      if (canvas && canvas.dataset.completedCycles !== cycleCount)
        canvas.dataset.completedCycles = cycleCount;
      draw(characterFrameAtTime(animation, elapsed));
      request = requestAnimationFrame(tick);
    }
    function updatePlayback() {
      if (request !== undefined) cancelAnimationFrame(request);
      request = undefined;
      lastTime = undefined;
      if (!canvas || !image || disposed) return;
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
  }, [animation, sheet, enabled, portrait]);
  return { canvasRef, fallbackRef };
}

type CharacterDisplayProps = {
  character: CharacterId;
  figure: Rect;
  plinth: Rect;
  presentationId: PresentationId;
  /** The player has entered the game (past the welcome screen). */
  entered: boolean;
};

export function CharacterDisplay({
  character,
  figure,
  plinth,
  presentationId,
  entered,
}: CharacterDisplayProps) {
  const { atlases, art, t } = useGameSession();
  const idle = useCharacterInactivity(entered && presentationId === "base");
  const animation = useMemo(
    () => characterAnimation(atlases, character, presentationId),
    [atlases, character, presentationId]
  );
  const sheet = art(sheetSlot(character, presentationId));
  // Each state's sheets in order of need, Base first, at low priority.
  const preload = preloadOrder.flatMap((state) =>
    characterIds.map((id) => art(sheetSlot(id, state)) ?? "")
  );
  const portrait = art(`character-${character}`);
  const { canvasRef, fallbackRef } = useCharacterSprite(
    animation,
    sheet,
    entered && (presentationId !== "base" || idle),
    preload,
    portrait
  );
  const size = animation?.size ?? { w: figure.width, h: figure.height };
  const spriteLayout = characterSpriteLayout(character, figure, size);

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
            ...spriteLayout,
            maxWidth: "none",
            visibility: "hidden",
          }}
        />
      </figure>
    </>
  );
}
