// The live dealer, filling its container, with the wheel close-up on top and
// background music. Ported from roulette-demo's stage/RouletteStage.tsx: its
// clips and music come in as URLs from the panel's assets.
import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import { fadeTo } from "../paint";
import type { DealerLibrary } from "./dealerLibrary";
import {
  CLIP_FADE_MS,
  DealerReel,
  ONE_OFF_ROLES,
  type OneOffRole,
} from "./dealerReel";
import { fade, reachTime, startPlayback, waitFor } from "./media";
import { BackgroundMusic } from "./music";
import type { TablePlacement } from "./tablePlacement";

/**
 * Moments in every wheel close-up, in seconds from its start (rendered from
 * roulette-handoff.blend; see bets-closed-1's notes in the dealer manifest).
 */
const WHEEL_TIMING = {
  /** The camera flies from the dealer's view of the wheel to the close-up. */
  flyIn: [0.21, 0.96],
  /** The ball comes to rest in its pocket. */
  ballSettles: 8.02,
} as const;

export interface RouletteStageHandle {
  /**
   * The dealer invites bets, then waits. After a round (`won` given) she
   * first congratulates or commiserates.
   */
  openBetting(won?: boolean): void;
  /**
   * The dealer closes betting and spins. As she lets go of the ball, the
   * close-up of the wheel landing on `result` takes over from the filmed
   * wheel and flies to the middle. Resolves when the ball settles; the
   * close-up then plays out and holds its last frame.
   */
  spin(result: number): Promise<void>;
  /** The dealer clears the table, behind the close-up. Resolves when she's done. */
  clearTable(): Promise<void>;
  /** Fades the wheel close-up away. */
  closeWheel(): Promise<void>;
}

const WHEEL_IN_MS = 120;
/** Quick: closing it is how the player gets back to the table. */
const WHEEL_OUT_MS = 250;
/** How long the result stays up when there's no table-clear clip. */
const RESULT_HOLD_MS = 3000;
/** The close-up's flight matches the rendered camera's ease in and out. */
const FLY_EASE = "cubic-bezier(0.42, 0, 0.58, 1)";
/**
 * The room behind the close-up, out of focus so the filmed wheel's ball
 * can't be seen next to the rendered one.
 */
const ROOM_FILTER = "blur(5px) saturate(0.85)";
const ROOM_IN_MS = 450;
/** The drawn layout gets out of the way of her hands. */
const COVER_FADE_MS = 250;

/** The footage's own ball sound gives way to the close-up's this fast. */
const HANDOFF_SOUND_MS = 150;

/**
 * Music sits this far under the dealer's voice, LU, and dips while she
 * speaks or the ball spins.
 */
const MUSIC_UNDER_VOICE_LU = 12;
const MUSIC_DUCK_DB = 6;
/** Her voice is mono and measured as one channel; two speakers play it ~3 LU louder. */
const MONO_ON_STEREO_LU = 3;

const dealerVideo = "absolute inset-0 size-full opacity-0";

const sleep = (ms: number) =>
  new Promise<void>((done) => window.setTimeout(done, ms));

/**
 * The live dealer, filling its container, with the wheel close-up on top and
 * background music. `table` is drawn over the footage in video pixels
 * (placement.width × placement.height) and scaled with it.
 */
export function RouletteStage({
  library,
  placement,
  muted,
  music: musicUrls,
  wheelUrl,
  label,
  table,
  children,
  ref,
}: {
  library: DealerLibrary;
  placement: TablePlacement;
  muted: boolean;
  /** The background music's tracks, once loaded. */
  music: readonly string[];
  /** The close-up that ends with the ball in pocket `n`. */
  wheelUrl: (n: number) => Promise<string>;
  /** The stage's accessible name. */
  label: string;
  table?: ReactNode;
  children?: ReactNode;
  ref?: Ref<RouletteStageHandle>;
}) {
  const hasTable = table != null;
  const {
    containerRef,
    latest: fitLatest,
    box: fit,
  } = useCoverFit(
    placement.width,
    placement.height,
    hasTable ? placement.bottom : null
  );
  const idleA = useRef<HTMLVideoElement>(null);
  const idleB = useRef<HTMLVideoElement>(null);
  const oneOff = useRef<Partial<Record<OneOffRole, HTMLVideoElement>>>({});
  const room = useRef<HTMLDivElement>(null);
  const tableBox = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const closeUpBox = useRef<HTMLDivElement>(null);
  const wheel = useRef<HTMLVideoElement>(null);
  const reel = useRef<DealerReel | null>(null);
  /** Counts spins, so closing an old close-up can't stop a new one. */
  const wheelRun = useRef(0);
  const music = useRef<BackgroundMusic | null>(null);
  const mutedNow = useRef(muted);
  /** Why the music is dipped: she speaks, or the ball is spinning. */
  const duck = useRef({ speech: false, wheel: false });
  /**
   * Why the drawn layout is hidden: her hands, she's clearing the table, or
   * no footage is showing yet (it would appear on its own, over black).
   */
  const cover = useRef({ hands: false, clearing: false, waiting: true });

  const dealerVideos = () =>
    [idleA.current, idleB.current, ...Object.values(oneOff.current)].filter(
      (el) => el != null
    );

  const applyDuck = () =>
    music.current?.setDucked(duck.current.speech || duck.current.wheel);

  const applyCover = (fadeMs = COVER_FADE_MS) => {
    const el = tableBox.current;
    if (!el) return;
    const { hands, clearing, waiting } = cover.current;
    const hidden = hands || clearing || waiting;
    // Only on a change: rewriting the transition on a no-op call would turn
    // an instant change made in the same frame back into a fade.
    if (el.dataset.hidden === String(hidden)) return;
    el.dataset.hidden = String(hidden);
    el.style.transition = fadeMs ? `opacity ${fadeMs}ms linear` : "none";
    el.style.opacity = hidden ? "0" : "";
    el.style.pointerEvents = hidden ? "none" : "";
    // Apply an instant change now, before anything can add a transition.
    if (!fadeMs) void getComputedStyle(el).opacity;
  };

  const tracks = musicUrls.join(" ");
  useEffect(() => {
    if (!tracks) return;
    const levels = {
      loudness: library.voiceLufs + MONO_ON_STEREO_LU - MUSIC_UNDER_VOICE_LU,
      duckDb: MUSIC_DUCK_DB,
    };
    const player = new BackgroundMusic(tracks.split(" "), levels);
    player.setMuted(mutedNow.current);
    player.setDucked(duck.current.speech || duck.current.wheel);
    music.current = player;
    return () => {
      player.dispose();
      music.current = null;
    };
  }, [library, tracks]);

  useEffect(() => {
    const [a, b] = [idleA.current, idleB.current];
    const els = oneOff.current;
    const closeUp = wheel.current;
    if (!a || !b || !ONE_OFF_ROLES.every((role) => els[role])) return;
    const dealer = new DealerReel(
      { idle: [a, b], oneOff: els as Record<OneOffRole, HTMLVideoElement> },
      library.roles,
      {
        clipStarted(clip) {
          // The first clip fades in from black: the layout comes with it.
          const first = cover.current.waiting;
          cover.current.waiting = false;
          // Her sweep and the round's chips can't both be on the table, so
          // the drawn layout stays hidden for the whole clip.
          cover.current.clearing = clip.role === "table-clear";
          applyCover(first ? CLIP_FADE_MS : COVER_FADE_MS);
        },
        speaking(on) {
          duck.current.speech = on;
          applyDuck();
        },
        layoutCovered(on) {
          cover.current.hands = on;
          applyCover();
        },
      }
    );
    reel.current = dealer;
    void dealer.play(["bets-open"]).then(() => {
      // No clip could show (none in the manifest): show the layout anyway.
      if (reel.current === dealer && cover.current.waiting) {
        cover.current.waiting = false;
        applyCover();
      }
    });
    return () => {
      dealer.dispose();
      reel.current = null;
      closeUp?.pause();
    };
  }, [library]);

  useEffect(() => {
    mutedNow.current = muted;
    for (const el of dealerVideos()) el.muted = muted;
    // The close-up carries the ball's sound.
    if (wheel.current) wheel.current.muted = muted;
    music.current?.setMuted(muted);
  }, [muted]);

  // A table layer that appears (the game opens, or the view changed) starts
  // as hidden as it should be, at once rather than with a fade.
  useLayoutEffect(() => applyCover(0), [hasTable]);

  /** Puts the close-up exactly over the footage's frame, where it starts. */
  const placeOnFootage = (box: HTMLDivElement, video: HTMLVideoElement) => {
    const { x, y, scale } = fitLatest.current;
    const footageW = placement.width * scale;
    box.style.transition = "none";
    box.style.transform = "";
    // The box's own place in the stage, to the sub-pixel.
    const at = box.getBoundingClientRect();
    const parent = box.offsetParent?.getBoundingClientRect() ?? at;
    // Where object-contain draws the video inside its box.
    const boxW = at.width;
    const boxH = at.height;
    const aspect = video.videoHeight
      ? video.videoWidth / video.videoHeight
      : placement.width / placement.height;
    const w = Math.min(boxW, boxH * aspect);
    const left = (boxW - w) / 2;
    const top = (boxH - w / aspect) / 2;
    const s = footageW / w;
    const tx = x - (at.left - parent.left) - s * left;
    const ty = y - (at.top - parent.top) - s * top;
    box.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`;
    // Commit it, so the flight later transitions from here.
    void box.offsetWidth;
  };

  /** Blurs and darkens the room behind the close-up, or brings it back. */
  const dimRoom = (on: boolean, ms: number, delayMs = 0) => {
    const timing = `${ms}ms ease-out ${delayMs}ms`;
    if (room.current) {
      room.current.style.transition = `filter ${timing}`;
      room.current.style.filter = on ? ROOM_FILTER : "";
    }
    if (scrim.current) {
      scrim.current.style.transition = `opacity ${timing}`;
      scrim.current.style.opacity = on ? "1" : "";
    }
  };

  useImperativeHandle(ref, () => ({
    openBetting(won) {
      const roles: OneOffRole[] =
        won === undefined
          ? ["bets-open"]
          : [won ? "congratulations" : "better-luck-next-time", "bets-open"];
      void reel.current?.play(roles);
    },

    async spin(result) {
      const dealer = reel.current;
      const el = wheel.current;
      const box = closeUpBox.current;
      if (!dealer || !el || !box) return;
      wheelRun.current++;
      // Load the close-up while the dealer spins the wheel.
      const url = await wheelUrl(result).catch(() => null);
      let loaded = Promise.resolve();
      if (url) {
        el.src = url;
        loaded = waitFor(el, "canplaythrough", 8000);
      }
      await new Promise<void>((released) => {
        // Released however the clip ends, failed included: the spin goes on.
        void dealer
          .play(["bets-closed"], { ballRelease: released })
          .then(released, released);
      });
      // Closed mid-spin.
      if (!url || reel.current !== dealer) return;
      await loaded;
      placeOnFootage(box, el);
      fade(el, 1, WHEEL_IN_MS);
      // The close-up brings its own ball sound: the footage's goes, so the
      // ball doesn't land twice, and the music dips while the ball spins.
      dealer.fadeSound(HANDOFF_SOUND_MS);
      duck.current.wheel = true;
      applyDuck();
      if (!(await startPlayback(el))) return;
      // Fly with the rendered camera, from the filmed wheel to the middle.
      const [from, to] = WHEEL_TIMING.flyIn;
      const delayMs = Math.max(0, from - el.currentTime) * 1000;
      box.style.transition = `transform ${(to - from) * 1000}ms ${FLY_EASE} ${delayMs}ms`;
      box.style.transform = "";
      dimRoom(true, ROOM_IN_MS, delayMs);
      await reachTime(el, WHEEL_TIMING.ballSettles);
      // The ball's at rest: the music comes back (the sound plays out).
      duck.current.wheel = false;
      applyDuck();
    },

    async clearTable() {
      const dealer = reel.current;
      if (dealer?.has("table-clear")) await dealer.play(["table-clear"]);
      else await sleep(RESULT_HOLD_MS);
    },

    async closeWheel() {
      const el = wheel.current;
      const box = closeUpBox.current;
      if (!el || !box) return;
      const run = wheelRun.current;
      // The drawn layout is back in full before the close-up starts to fade,
      // or the footage's own layout shows through while both fade. Whatever
      // hid it (her sweep in table-clear) has been cut or has ended.
      cover.current = { hands: false, clearing: false, waiting: false };
      applyCover(0);
      fade(el, 0, WHEEL_OUT_MS);
      dimRoom(false, WHEEL_OUT_MS);
      await sleep(WHEEL_OUT_MS);
      // A new spin took the close-up over meanwhile.
      if (run !== wheelRun.current) return;
      el.pause();
      duck.current.wheel = false;
      applyDuck();
      el.removeAttribute("src");
      el.load();
      box.style.transition = "none";
      box.style.transform = "";
    },
  }));

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 overflow-hidden bg-(color:--game-ink)"
      role="img"
      aria-label={label}
    >
      {/* The footage at its own size, scaled to cover the container. */}
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{
          width: placement.width,
          height: placement.height,
          transform: `translate(${fit.x}px, ${fit.y}px) scale(${fit.scale})`,
        }}
      >
        <div ref={room} className="absolute inset-0">
          {/* The reel gives every dealer video its source, from the manifest. */}
          <div className="absolute inset-0 isolate">
            <video
              ref={idleA}
              preload="auto"
              playsInline
              disablePictureInPicture
              className={dealerVideo}
            />
            <video
              ref={idleB}
              preload="auto"
              playsInline
              disablePictureInPicture
              className={dealerVideo}
            />
            {ONE_OFF_ROLES.map((role) => (
              <video
                key={role}
                ref={(el) => {
                  oneOff.current[role] = el ?? undefined;
                }}
                preload="auto"
                playsInline
                disablePictureInPicture
                className={dealerVideo}
              />
            ))}
          </div>

          {table && (
            <div ref={tableBox} className="absolute inset-0 isolate">
              {table}
            </div>
          )}
        </div>
      </div>

      {/* Darkens the room behind the wheel close-up. */}
      <div
        ref={scrim}
        className="pointer-events-none absolute inset-0 opacity-0"
        style={{
          background: `radial-gradient(ellipse at center, ${fadeTo("shade", 0.35)}, ${fadeTo("shade", 0.8)})`,
        }}
      />
      {/*
        Transparent around the wheel (VP9 with alpha). Its box is where the
        close-up ends up; spin() starts it over the footage's frame instead.
      */}
      <div
        ref={closeUpBox}
        className="pointer-events-none absolute top-[6%] left-0 h-[93%] w-full origin-top-left"
      >
        <video
          ref={wheel}
          preload="auto"
          playsInline
          disablePictureInPicture
          className="size-full object-contain opacity-0"
        />
      </div>

      {children}
    </div>
  );
}

/**
 * Scales footage of `width` × `height` to cover its container, like
 * object-fit: cover. When cropping vertically it keeps more of the top (the
 * dealer) than the bottom, unless `keepBottom` (video pixels) must stay in
 * view, as the table does when chips go on it.
 */
function useCoverFit(width: number, height: number, keepBottom: number | null) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ scale: 1, x: 0, y: 0 });
  /** The same, for code that runs outside render. */
  const latest = useRef(fit);
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const box = el.getBoundingClientRect();
      const scale = Math.max(box.width / width, box.height / height);
      const visible = box.height / scale;
      const crop = height - visible;
      let top = crop * 0.3;
      if (keepBottom !== null) {
        top = Math.min(crop, Math.max(top, keepBottom - visible));
      }
      latest.current = {
        scale,
        x: (box.width - width * scale) / 2,
        y: -top * scale,
      };
      setFit(latest.current);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [width, height, keepBottom]);
  return { containerRef, latest, box: fit };
}
