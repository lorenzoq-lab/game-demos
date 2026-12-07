// Sequences the dealer's clips. Ported from roulette-demo's
// stage/dealerReel.ts.
import type { PlayableClip } from "./dealerLibrary";
import { fade, seekTo, startPlayback } from "./media";
import { ShuffleBag } from "./shuffleBag";

/** The dealer's one-off clips, by role. Idle clips fill the time between. */
export const ONE_OFF_ROLES = [
  "bets-open",
  "bets-closed",
  "congratulations",
  "better-luck-next-time",
  "table-clear",
] as const;
export type OneOffRole = (typeof ONE_OFF_ROLES)[number];
const IDLE_ROLE = "idle";

/** Things to run when a clip reaches one of its timeline events, by name. */
export type Cues = Partial<Record<string, () => void>>;

/** What the reel reports as clips play. Each fires when its value changes. */
export interface ReelListener {
  /** A clip comes on, one-off or idle. */
  clipStarted?(clip: PlayableClip): void;
  /** The dealer is speaking, from just before to just after. */
  speaking?(on: boolean): void;
  /** Her hands are over the layout, from just before they get there. */
  layoutCovered?(on: boolean): void;
}

/** Dissolve into a one-off clip, and between idle loops. */
export const CLIP_FADE_MS = 220;
const LOOP_FADE_MS = 400;
/** Music dips a moment before she speaks and comes back after. */
const SPEECH_LEAD_S = 0.25;
const SPEECH_TAIL_S = 0.35;
/** A drawn layout must be gone before her hands arrive. */
const COVER_LEAD_S = 0.35;
const COVER_TAIL_S = 0.15;
/**
 * Shorter spans don't hide the layout: with the lead and tail it would flash
 * away and back for most of a second, which shows more than a fingertip
 * hidden for a moment.
 */
const MIN_COVER_S = 0.5;

const within = (
  spans: readonly (readonly [number, number])[],
  t: number,
  lead: number,
  tail: number
) => spans.some(([start, end]) => t >= start - lead && t < end + tail);

/**
 * Sequences the dealer footage: one-off clips ("place your bets", the spin,
 * her reaction), then idle clips in shuffled order until the next one-off.
 * Clips change with a short dissolve.
 *
 * Every one-off role has its own element, loaded with that role's next clip
 * so it can start at once. Two elements take turns with the idle clips: one
 * shows while the other is loaded with the next clip, rewound and hidden.
 */
export class DealerReel {
  private readonly idle: readonly HTMLVideoElement[];
  private readonly oneOff: Record<OneOffRole, HTMLVideoElement>;
  /** Each element's source of clips. Both idle elements share one. */
  private readonly bags = new Map<HTMLVideoElement, ShuffleBag<PlayableClip>>();
  /** The clip each element holds. */
  private readonly loaded = new Map<HTMLVideoElement, PlayableClip>();
  private readonly listener: ReelListener;
  private front: HTMLVideoElement | null = null;
  private nextIdle = 0;
  private generation = 0;
  private z = 1;
  private disposed = false;
  private state = { speaking: false, covered: false };

  constructor(
    elements: {
      idle: readonly HTMLVideoElement[];
      oneOff: Record<OneOffRole, HTMLVideoElement>;
    },
    roles: ReadonlyMap<string, readonly PlayableClip[]>,
    listener: ReelListener = {}
  ) {
    // Copies: the caller's ref objects change as React mounts and unmounts.
    this.idle = [...elements.idle];
    this.oneOff = { ...elements.oneOff };
    this.listener = listener;
    const idleClips = roles.get(IDLE_ROLE) ?? [];
    if (idleClips.length > 0) {
      const bag = new ShuffleBag(idleClips);
      for (const el of this.idle) this.bags.set(el, bag);
    }
    for (const role of ONE_OFF_ROLES) {
      const clips = roles.get(role) ?? [];
      if (clips.length > 0)
        this.bags.set(this.oneOff[role], new ShuffleBag(clips));
    }
    // Load every element's first clip while the opening clip plays.
    for (const el of this.elements()) this.ready(el);
  }

  /**
   * Plays one-off clips in order, firing cues on the way, then goes back to
   * the idle loop. Roles without clips are skipped. Resolves as the last
   * clip ends, or when another play() cuts in.
   */
  async play(roles: readonly OneOffRole[], cues: Cues = {}) {
    const gen = ++this.generation;
    const fired = new Set<string>();
    for (const role of roles) {
      const el = this.oneOff[role];
      const clip = this.loaded.get(el);
      if (!clip) continue;
      await seekTo(el, 0);
      if (!this.isCurrent(gen)) return;
      el.volume = 1;
      this.show(el, CLIP_FADE_MS);
      this.listener.clipStarted?.(clip);
      if (await startPlayback(el)) {
        await this.watch(el, clip, gen, cues, fired);
      }
      if (!this.isCurrent(gen)) return;
    }
    // Cues no clip reached (missing, couldn't play, ended early) still run.
    for (const [name, run] of Object.entries(cues)) {
      if (!fired.has(name)) run?.();
    }
    this.report(false, false);
    void this.loopIdle(gen);
  }

  /** Whether the manifest has a clip this browser plays for `role`. */
  has(role: OneOffRole) {
    return this.loaded.has(this.oneOff[role]);
  }

  /**
   * Fades out the sound of the clip on show, when another sound takes over.
   * The next play() of that clip has its sound back.
   */
  fadeSound(ms: number) {
    const el = this.front;
    if (!el) return;
    const from = el.volume;
    const start = performance.now();
    // Timers, not frames: the fade must finish in a background tab too.
    const timer = window.setInterval(() => {
      const k = Math.min(1, (performance.now() - start) / ms);
      el.volume = from * (1 - k);
      if (k === 1) window.clearInterval(timer);
    }, 15);
  }

  dispose() {
    this.disposed = true;
    this.generation++;
    for (const el of this.elements()) el.pause();
    this.report(false, false);
  }

  private elements() {
    return [...this.idle, ...Object.values(this.oneOff)];
  }

  private isCurrent(gen: number) {
    return gen === this.generation && !this.disposed;
  }

  private async loopIdle(gen: number) {
    // Without idle clips, the one-off clip holds on its last frame.
    const first = this.idle[0];
    if (!first || !this.bags.has(first)) return;
    // Give whoever awaited play() a turn first: if they play another clip
    // straight away, no idle clip starts in between.
    await new Promise((next) => window.setTimeout(next, 0));
    while (this.isCurrent(gen)) {
      const el = this.idle[this.nextIdle]!;
      this.nextIdle = (this.nextIdle + 1) % this.idle.length;
      const clip = this.loaded.get(el);
      await seekTo(el, 0);
      if (!clip || !this.isCurrent(gen)) return;
      this.show(el, LOOP_FADE_MS);
      this.listener.clipStarted?.(clip);
      if (!(await startPlayback(el))) return;
      await this.watch(el, clip, gen, {}, new Set());
    }
  }

  /** Puts `el` on top, fading it in, then stops whatever it covered. */
  private show(el: HTMLVideoElement, fadeMs: number) {
    const previous = this.front;
    this.front = el;
    el.style.zIndex = String(++this.z);
    fade(el, 1, fadeMs);
    if (!previous || previous === el) return;
    window.setTimeout(() => {
      if (this.front === previous || this.disposed) return;
      previous.pause();
      fade(previous, 0, 0);
      this.ready(previous);
    }, fadeMs);
  }

  /** Readies a hidden element for its next turn, with its role's next clip. */
  private ready(el: HTMLVideoElement) {
    const bag = this.bags.get(el);
    if (!bag) return;
    const clip = bag.next();
    if (this.loaded.get(el) !== clip) {
      this.loaded.set(el, clip);
      el.src = clip.url;
    }
    void seekTo(el, 0);
  }

  private report(speaking: boolean, covered: boolean) {
    if (speaking !== this.state.speaking) this.listener.speaking?.(speaking);
    if (covered !== this.state.covered) this.listener.layoutCovered?.(covered);
    this.state = { speaking, covered };
  }

  /**
   * Follows `clip` frame by frame: runs cues and reports speech and hands.
   * Resolves a dissolve's length before the end, leaving time to fade into
   * what comes next.
   */
  private watch(
    el: HTMLVideoElement,
    clip: PlayableClip,
    gen: number,
    cues: Cues,
    fired: Set<string>
  ) {
    const tailS = LOOP_FADE_MS / 1000;
    const covers = clip.layoutCovered.filter(
      ([start, end]) => end - start >= MIN_COVER_S
    );
    return new Promise<void>((resolve) => {
      const endAt = () => (el.duration || 0) - tailS;
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        resolve();
      };
      // Safety net in case frames stop arriving.
      const timer = window.setTimeout(
        finish,
        Math.max(0, endAt() - el.currentTime) * 1000 + 2000
      );
      const step: VideoFrameRequestCallback = (_now, meta) => {
        if (done) return;
        if (!this.isCurrent(gen)) return finish();
        const t = meta.mediaTime;
        for (const [name, at] of Object.entries(clip.events)) {
          const run = cues[name];
          if (run && !fired.has(name) && t >= at) {
            fired.add(name);
            run();
          }
        }
        this.report(
          within(clip.speech, t, SPEECH_LEAD_S, SPEECH_TAIL_S),
          within(covers, t, COVER_LEAD_S, COVER_TAIL_S)
        );
        if (t >= endAt() || el.ended || el.paused) finish();
        else el.requestVideoFrameCallback(step);
      };
      el.requestVideoFrameCallback(step);
    });
  }
}
