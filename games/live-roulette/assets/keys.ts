// live-roulette's asset keys: every file its panel and skins ask for.
// assets:build builds them into a version and moves assets.lock.json to it.
//
// Where each comes from (games/live-roulette/assets/):
//   generated/dealer/   the processed dealer clips and their manifest, made
//                       from src/dealer/source by roulette-demo's clip tools
//                       (to move here as dvc.yaml stages: docs/TODO.md)
//   src/wheel/          the wheel close-ups, one per pocket, rendered
//   src/sounds/         the background music
// Pure data, so tools and tests can import it. The build takes the one
// exported list of strings as the keys.

/** The dealer manifest: which clips there are and when to play them. */
export const DEALER_MANIFEST = "dealer/manifest.json";

/** The processed dealer clips by id, as the manifest lists them. */
const DEALER_CLIPS: readonly string[] = [
  "bets-closed-1",
  "bets-open-1",
  "bets-open-2",
  "bets-open-3",
  "better-luck-next-time-1",
  "better-luck-next-time-2",
  "congratulations-1",
  "congratulations-2",
  "idle-1",
  "idle-2",
  "idle-3",
  "idle-4",
  "idle-5",
  "idle-6",
  "idle-7",
  "idle-8",
  "table-clear-1",
];

/** Each dealer clip comes as WebM (VP9, Opus) and MP4 (H.264, AAC). */
const DEALER_FORMATS = ["webm", "mp4"] as const;

/**
 * The wheel close-up that ends with the ball in pocket `n`, its sound baked
 * in, transparent around the wheel (VP9 with alpha).
 */
export const wheelKey = (n: number): string => `wheel/${n}.webm`;

/** The background music: two tracks, played back to back. */
export const MUSIC = ["sounds/bg-1.mp3", "sounds/bg-2.mp3"] as const;

export const liveRouletteAssetKeys: readonly string[] = [
  DEALER_MANIFEST,
  ...DEALER_CLIPS.flatMap((id) =>
    DEALER_FORMATS.map((format) => `dealer/${id}.${format}`)
  ),
  ...Array.from({ length: 37 }, (_, n) => wheelKey(n)),
  ...MUSIC,
];
