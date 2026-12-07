// The panel's own settings: slots-demo's presentation timings, Autoplay
// options and character playback. None of them changes a result: the server
// draws and pays every spin.
import type { PresentationId } from "../rules/slots";

export const timing = {
  /** How long a win or feature presentation shows before the next step. */
  resultDisplayMs: 4_500,
  freeSpinGapMs: 350,
  freeSpinSummaryMs: 4_500,
  autoplayGapMs: 350,
  /** How long to wait for an answer before sending a step of play again. */
  retryMs: 2_000,
  normal: { firstReelMs: 1_050, staggerMs: 220 },
  turbo: { firstReelMs: 350, staggerMs: 90 },
} as const;

/** When reel `index` lands after a spin starts. */
export function reelStopDuration(turbo: boolean, index: number): number {
  const speed = turbo ? timing.turbo : timing.normal;
  return speed.firstReelMs + index * speed.staggerMs;
}

export const autoplayOptions = [5, 10, 25] as const;
export type AutoplayCount = (typeof autoplayOptions)[number];
export const defaultAutoplaySpins: AutoplayCount = 5;

export const isAutoplayCount = (count: number): count is AutoplayCount =>
  autoplayOptions.some((option) => option === count);

/** Shared by both characters. Event counts are intentionally 2 or 3. */
export const characterPlayback = {
  inactivityMs: 5_000,
  eventAnimationCycles: 2,
} satisfies { inactivityMs: number; eventAnimationCycles: 2 | 3 };

export const characterIds = ["lina", "hanea"] as const;
export type CharacterId = (typeof characterIds)[number];

export type CharacterMotionSequence = {
  duration: number;
  beats: readonly (readonly [number, number])[];
};
type Reaction = {
  entrance: CharacterMotionSequence;
  loop: CharacterMotionSequence;
};

/**
 * slots-demo's grounded body dips on the flat portraits, for the CSS
 * animation mode (a development option): not claps or changes of expression.
 */
export const characterMotion: Record<PresentationId, Reaction> = {
  base: {
    entrance: {
      duration: 700,
      beats: [
        [0, 0],
        [0.5, 1],
        [1, 0],
      ],
    },
    loop: {
      duration: 5200,
      beats: [
        [0, 0],
        [0.3, 2.2],
        [0.58, 0.4],
        [0.8, 1.6],
        [1, 0],
      ],
    },
  },
  winning: {
    entrance: {
      duration: 640,
      beats: [
        [0, 0],
        [0.25, 12],
        [0.55, 0],
        [0.8, 6],
        [1, 0],
      ],
    },
    loop: {
      duration: 1900,
      beats: [
        [0, 0],
        [0.16, 10],
        [0.32, 0],
        [0.48, 9],
        [0.65, 0],
        [0.8, 4],
        [1, 0],
      ],
    },
  },
  "big-win": {
    entrance: {
      duration: 820,
      beats: [
        [0, 0],
        [0.16, 13],
        [0.32, 21],
        [0.55, 0],
        [0.75, 16],
        [1, 0],
      ],
    },
    loop: {
      duration: 2250,
      beats: [
        [0, 0],
        [0.08, 20],
        [0.17, 0],
        [0.25, 17],
        [0.34, 0],
        [0.43, 8],
        [0.51, 0],
        [0.61, 0],
        [0.69, 20],
        [0.77, 0],
        [0.85, 15],
        [0.93, 3],
        [1, 0],
      ],
    },
  },
  bonus: {
    entrance: {
      duration: 700,
      beats: [
        [0, 0],
        [0.25, 16],
        [0.5, 0],
        [0.76, 10],
        [1, 0],
      ],
    },
    loop: {
      duration: 2050,
      beats: [
        [0, 0],
        [0.15, 14],
        [0.3, 0],
        [0.47, 12],
        [0.62, 0],
        [0.8, 7],
        [1, 0],
      ],
    },
  },
  "free-spins": {
    entrance: {
      duration: 720,
      beats: [
        [0, 0],
        [0.3, 11],
        [0.6, 0],
        [0.8, 5],
        [1, 0],
      ],
    },
    loop: {
      duration: 2900,
      beats: [
        [0, 0],
        [0.2, 9],
        [0.4, 0],
        [0.65, 6],
        [0.82, 1],
        [1, 0],
      ],
    },
  },
};

export const characterMotionVariation: Record<
  CharacterId,
  { pace: number; amplitude: number; delay: number }
> = {
  lina: { pace: 1, amplitude: 1, delay: 0 },
  hanea: { pace: 1.09, amplitude: 0.96, delay: 75 },
};

/** The development preview and its options show only in development builds. */
export const developmentPreview = process.env.NODE_ENV === "development";
