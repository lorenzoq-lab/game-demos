// The dealer clips the panel can play, read from the dealer manifest when the
// table opens: which clips exist, what each is for, a URL for each in a format
// this browser plays, and where the table is in the footage. Adapted from
// roulette-demo's dealerLibrary.ts: files come through the panel's assets.
import type { PanelAssets } from "@casino/sdk-additions/panel";
import { DEALER_MANIFEST } from "../../assets/keys";
import {
  DEALER_MANIFEST_VERSION,
  type DealerClip,
  type DealerFormat,
  type DealerManifest,
  type PlayingArea,
  type Span,
} from "./dealerManifest";

/** A processed dealer clip, in a format this browser plays. */
export interface PlayableClip {
  id: string;
  role: string;
  url: string;
  /** When she speaks. */
  speech: readonly Span[];
  /** When her hands are over the layout. */
  layoutCovered: readonly Span[];
  /** Named moments, e.g. ballRelease, in seconds. */
  events: Readonly<Record<string, number>>;
}

export interface DealerLibrary {
  /** The footage's size: the stage and table layers use these pixels. */
  width: number;
  height: number;
  playingArea: PlayingArea;
  /** The voice's loudness in every clip, LUFS. */
  voiceLufs: number;
  /** Playable clips by role. A role with none is absent. */
  roles: ReadonlyMap<string, readonly PlayableClip[]>;
}

/** WebM first: smaller, and every desktop browser plays it. */
const FORMATS: readonly DealerFormat[] = ["webm", "mp4"];

/** The format of `clip` this browser plays (`canPlay` asks it), or null. */
export function pickFile(
  clip: DealerClip,
  canPlay: (type: string) => boolean
): { key: string; type: string } | null {
  const files = clip.outputs?.files;
  for (const format of FORMATS) {
    const file = files?.[format];
    if (file && canPlay(file.type)) return file;
  }
  return null;
}

/** Why `manifest` can't be read, or null. */
export function manifestProblem(manifest: unknown): string | null {
  const m = manifest as Partial<DealerManifest> | null;
  if (!m || typeof m !== "object") return "the dealer manifest isn't JSON";
  if (m.version !== DEALER_MANIFEST_VERSION)
    return `the dealer manifest is version ${String(m.version)}; this game reads version ${DEALER_MANIFEST_VERSION}`;
  if (!m.frame || !m.playingArea || !Array.isArray(m.clips))
    return "the dealer manifest is incomplete";
  return null;
}

export async function loadDealerLibrary(
  assets: PanelAssets
): Promise<DealerLibrary> {
  const bytes = await assets.bytes(DEALER_MANIFEST);
  const manifest = JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  const problem = manifestProblem(manifest);
  if (problem) throw new Error(problem);
  const m = manifest as DealerManifest;
  const probe = document.createElement("video");
  const canPlay = (type: string): boolean => probe.canPlayType(type) !== "";
  const playable = await Promise.all(
    m.clips.map(async (clip): Promise<PlayableClip | null> => {
      const file = pickFile(clip, canPlay);
      if (!file) return null;
      return {
        id: clip.id,
        role: clip.role,
        url: await assets.url(file.key),
        speech: clip.timeline.speech,
        layoutCovered: clip.timeline.layoutCovered,
        events: clip.timeline.events,
      };
    })
  );
  const roles = new Map<string, PlayableClip[]>();
  for (const clip of playable) {
    if (clip) roles.set(clip.role, [...(roles.get(clip.role) ?? []), clip]);
  }
  return {
    width: m.frame.width,
    height: m.frame.height,
    playingArea: m.playingArea,
    voiceLufs: m.audio.loudnessLufs,
    roles,
  };
}
