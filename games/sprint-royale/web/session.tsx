"use client";
// The panel's shared session: the controller's state and actions, the audio,
// what the reels show, the wording and the art. Components read it with
// useGameSession, as slots-demo's did.
import {
  createContext,
  useContext,
  type CSSProperties,
  type ImgHTMLAttributes,
} from "react";
import type { Atlases } from "./characters/atlas";
import type { GameAudio, GameAudioState } from "./audio/game-audio";
import type { SlotGameController, SlotGameState } from "./controller";
import type { SymbolBurstEvent } from "./events";
import type { Presentation } from "./presentations";
import type { SandboxApi } from "./sandbox";
import type { UiSprite } from "./sprites";

export type Translate = (
  key: string,
  vars?: Readonly<Record<string, string | number>>
) => string;

export type Session = {
  state: SlotGameState;
  actions: SlotGameController;
  audio: GameAudio;
  audioState: GameAudioState;
  presentation: Presentation;
  t: Translate;
  /** A URL for a sprite's file (assets/files.ts) once loaded, else null. */
  art: (slot: string) => string | null;
  /** A URL for any of the game's asset keys, fetched on demand. */
  url: (key: string) => Promise<string>;
  /** The latest paid spin's winning cells, for the bursts and ribbons. */
  symbolBurst: SymbolBurstEvent;
  /** Moves each time a win is credited, for the win display's highlight. */
  winEvent: number;
  atlases: Atlases;
  /** The panel's root, outside the scaled stage: dialogs and the chat go here. */
  portal: HTMLElement | null;
  /** The player has pressed Play and the first screen has loaded. */
  entered: boolean;
  /** The tutorial and the development testing tool (practice sessions). */
  tutorial: SandboxApi["tutorial"];
  testingTool: SandboxApi["testingTool"];
  reportVisualReady: SandboxApi["reportVisualReady"];
  reportReelReveal: SandboxApi["reportReelReveal"];
};

export const GameSession = createContext<Session | null>(null);

export function useGameSession(): Session {
  const session = useContext(GameSession);
  if (!session) throw new Error("Game controls must be inside the panel");
  return session;
}

type ArtProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  slot: string;
};

/** A sprite's picture, once its file has loaded. */
export function Art({ slot, alt = "", draggable = false, ...props }: ArtProps) {
  const { art } = useGameSession();
  const src = art(slot);
  if (!src) return null;
  return (
    // The host's cached blob URL: next/image has nothing to optimise.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} draggable={draggable} data-art={slot} {...props} />
  );
}

type UiImageProps = {
  sprite: UiSprite;
  alt?: string;
  className?: string;
};

/** Draws a sprite at its registered canvas size. No crop, no cover. */
export function UiImage({ sprite, alt = "", className }: UiImageProps) {
  const style: CSSProperties = {
    display: "block",
    width: sprite.width,
    height: sprite.height,
    maxWidth: "none",
  };
  return (
    <Art
      slot={sprite.slot}
      alt={alt}
      width={sprite.width}
      height={sprite.height}
      className={className}
      style={style}
    />
  );
}

export type { SlotGameState };
