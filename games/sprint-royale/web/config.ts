// The panel's own settings: slots-demo's presentation timings, Autoplay
// options and character playback. None of them changes a result: the server
// draws and pays every spin.

export const timing = {
  /** How long a win or feature presentation shows before the next step. */
  resultDisplayMs: 4_500,
  freeSpinGapMs: 350,
  freeSpinSummaryMs: 4_500,
  autoplayGapMs: 350,
  /** How long to wait for an answer before sending a step of play again. */
  retryMs: 2_000,
  /**
   * Each reel's deceleration is `motionStaggerMs` longer than the one before,
   * and it lands `landingStaggerMs` after it: the reels loop at full speed
   * for the difference before they start to slow.
   */
  normal: { firstReelMs: 1_050, motionStaggerMs: 220, landingStaggerMs: 395 },
  turbo: { firstReelMs: 350, motionStaggerMs: 90, landingStaggerMs: 160 },
} as const;

/** How long reel `index` takes to slow down and land. */
export function reelStopDuration(turbo: boolean, index: number): number {
  const speed = turbo ? timing.turbo : timing.normal;
  return speed.firstReelMs + index * speed.motionStaggerMs;
}

/** How long reel `index` loops at full speed before it starts to slow. */
export function reelStopDelay(turbo: boolean, index: number): number {
  const speed = turbo ? timing.turbo : timing.normal;
  return index * (speed.landingStaggerMs - speed.motionStaggerMs);
}

/** When reel `index` lands after a spin starts. */
export const reelStopTime = (turbo: boolean, index: number): number =>
  reelStopDelay(turbo, index) + reelStopDuration(turbo, index);

/** The supplied symbol bursts: 512 square, 60 frames at 30 fps, one play. */
export const symbolBurstNaturalDurationMs = 2_000;
/** How long a presentation takes to leave, and when bursts start after a win. */
export const presentationExitMs = 180;
export const symbolBurstDelayMs = 200;
/** A paid spin's ordinary win holds long enough for its bursts to play out. */
export const regularWinTiming = {
  holdMs: Math.max(
    2_200 - presentationExitMs,
    symbolBurstDelayMs + symbolBurstNaturalDurationMs
  ),
} as const;

export const autoplayOptions = [5, 10, 25] as const;
export type AutoplayCount = (typeof autoplayOptions)[number];
export const defaultAutoplaySpins: AutoplayCount = 5;

export const isAutoplayCount = (count: number): count is AutoplayCount =>
  autoplayOptions.some((option) => option === count);

/** Both characters' Base inactivity delay; an event's animation lasts as its presentation does. */
export const characterPlayback = {
  inactivityMs: 5_000,
} satisfies { inactivityMs: number };

export const characterIds = ["lina", "hanea"] as const;
export type CharacterId = (typeof characterIds)[number];

/** The testing tool shows only in development builds. */
export const developmentTools = process.env.NODE_ENV === "development";
