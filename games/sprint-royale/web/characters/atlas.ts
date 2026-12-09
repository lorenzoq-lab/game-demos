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

/**
 * Where each character's figure sits in its static portrait and in its Base
 * sprite canvas, measured at alpha above 16/255 so faint export fringes don't
 * count. The Base bounds cover all of its frames, so poses never change the
 * scale or anchor. These register the sprites; they crop nothing.
 */
export const characterSpriteRegistration = {
  lina: {
    staticSize: { w: 1075, h: 1463 },
    staticBounds: { x: 16, y: 8, w: 1037, h: 1455 },
    baseBounds: { x: 26, y: 64, w: 458, h: 666 },
  },
  hanea: {
    staticSize: { w: 1039, h: 1514 },
    staticBounds: { x: 30, y: 7, w: 999, h: 1507 },
    baseBounds: { x: 76, y: 64, w: 384, h: 666 },
  },
} as const satisfies Record<
  CharacterId,
  { staticSize: SpriteSize; staticBounds: SpriteRect; baseBounds: SpriteRect }
>;

/**
 * The sprite canvas's box in the figure: one uniform scale that matches the
 * portrait's visible height, centre and baseline, with the whole canvas,
 * padding included, kept.
 */
export function characterSpriteLayout(
  character: CharacterId,
  figure: { width: number; height: number },
  canvas: SpriteSize
) {
  const { staticSize, staticBounds, baseBounds } =
    characterSpriteRegistration[character];
  const scale = (figure.height * staticBounds.h) / staticSize.h / baseBounds.h;
  const center =
    (figure.width * (staticBounds.x + staticBounds.w / 2)) / staticSize.w;
  const bottom =
    figure.height * (1 - (staticBounds.y + staticBounds.h) / staticSize.h);
  return {
    width: canvas.w * scale,
    height: canvas.h * scale,
    left: center - (baseBounds.x + baseBounds.w / 2) * scale,
    bottom: bottom - (canvas.h - baseBounds.y - baseBounds.h) * scale,
  };
}
