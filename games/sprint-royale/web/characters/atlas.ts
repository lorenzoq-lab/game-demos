// The characters' sprite-sheet atlases (TexturePacker-style JSON, read by key)
// and the animations made from them. The sheets themselves are sprites.
import type { PresentationId } from "../../rules/slots";
import type { CharacterId } from "../config";

export type SpriteSize = { w: number; h: number };
export type SpriteRect = SpriteSize & { x: number; y: number };
export type SpriteFrame = {
  frame: SpriteRect;
  rotated: boolean;
  trimmed: boolean;
  spriteSourceSize: SpriteRect;
  sourceSize: SpriteSize;
  duration: number;
};
export type SpriteAtlas = {
  frames: Record<string, SpriteFrame>;
  animations: Record<string, readonly string[]>;
  meta: { image: string; size: SpriteSize };
};
export type CharacterAnimation = {
  /** The sheet's sprite name. */
  slot: string;
  frames: readonly SpriteFrame[];
  frameNames: readonly string[];
  duration: number;
  size: SpriteSize;
};

/** Each presentation's sequence name, as in the files' names. */
const sequences: Record<PresentationId, string> = {
  base: "base",
  winning: "winning",
  "big-win": "big_win",
  bonus: "bonus",
  "free-spins": "free_spins",
};

/** The atlas's asset key. */
export const atlasKey = (character: CharacterId, state: PresentationId) =>
  `characters/animations/sheets/${character}/${sequences[state]}.json`;

/** The sheet's sprite name. */
export const sheetSlot = (character: CharacterId, state: PresentationId) =>
  `sheet-${character}-${state}`;

export type Atlases = Readonly<Record<string, SpriteAtlas>>;

/** The animation of `character` in `state`, or null until its atlas loads. */
export function characterAnimation(
  atlases: Atlases,
  character: CharacterId,
  state: PresentationId
): CharacterAnimation | null {
  const atlas = atlases[atlasKey(character, state)];
  if (!atlas) return null;
  const frameNames = atlas.animations[sequences[state]];
  if (!frameNames?.length)
    throw new Error(`Missing character animation: ${character}/${state}`);
  const frames = frameNames.map((name) => {
    const frame = atlas.frames[name];
    if (
      !frame ||
      frame.rotated ||
      frame.duration <= 0 ||
      frame.frame.x < 0 ||
      frame.frame.y < 0 ||
      frame.frame.x + frame.frame.w > atlas.meta.size.w ||
      frame.frame.y + frame.frame.h > atlas.meta.size.h
    )
      throw new Error(`Incompatible character frame: ${name}`);
    return frame;
  });
  const size = frames[0]!.sourceSize;
  if (
    frames.some(
      (frame) => frame.sourceSize.w !== size.w || frame.sourceSize.h !== size.h
    )
  )
    throw new Error(`Inconsistent character canvas: ${character}/${state}`);
  return {
    slot: sheetSlot(character, state),
    frames,
    frameNames,
    size,
    duration: frames.reduce((sum, frame) => sum + frame.duration, 0),
  };
}

/** The frame on show `elapsed` ms into the animation. */
export function characterFrameAtTime(
  animation: CharacterAnimation,
  elapsed: number
): number {
  let remaining = elapsed % animation.duration;
  for (let index = 0; index < animation.frames.length; index += 1) {
    const duration = animation.frames[index]!.duration;
    if (remaining < duration) return index;
    remaining -= duration;
  }
  return 0;
}
