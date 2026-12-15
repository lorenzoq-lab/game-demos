"use client";
// Bato Bato Pick's background music: the playlist's songs back to back, in
// order, round again after the last, for as long as the panel is open. Each
// song streams from its asset key (assets.url, not preloaded: a song is
// megabytes) through an <audio> element, routed through Web Audio so its
// volume can be set everywhere (an <audio> element's own volume is fixed on
// iOS). Browsers keep audio silent until the page has had a click or key
// press, so it starts on the first one. The player's Music volume and the
// mute button (Settings.tsx) set its level.
import { useEffect, useRef } from "react";
import type { PanelAssets } from "@game-demos/shared/panel";
import { MUSIC } from "../assets/files";

/** The songs, in the order they play. */
export const PLAYLIST: readonly string[] = Object.values(MUSIC);

/** The song after `index`, round again after the last. */
export function nextSong(index: number, count: number): number {
  return count === 0 ? 0 : (index + 1) % count;
}

/** The music's level, 0 to 1, for a volume of 0 to 100: heard as even steps. */
export function musicLevel(volume: number, muted: boolean): number {
  if (muted) return 0;
  const v = Math.min(100, Math.max(0, volume)) / 100;
  return v * v;
}

/** How quickly the level follows a change, in seconds. */
const GLIDE_S = 0.08;

class Music {
  private readonly ctx = new AudioContext();
  private readonly level = this.ctx.createGain();
  private readonly audio = new Audio();
  private index = 0;
  private disposed = false;

  constructor(
    private readonly urls: readonly string[],
    gain: number
  ) {
    this.level.gain.value = gain;
    this.audio.crossOrigin = "anonymous";
    this.audio.preload = "auto";
    this.ctx
      .createMediaElementSource(this.audio)
      .connect(this.level)
      .connect(this.ctx.destination);
    this.audio.addEventListener("ended", this.next);
    this.audio.src = urls[0] ?? "";
    window.addEventListener("pointerdown", this.start);
    window.addEventListener("keydown", this.start);
    this.start();
  }

  setGain(gain: number): void {
    this.level.gain.setTargetAtTime(gain, this.ctx.currentTime, GLIDE_S);
  }

  /** Plays, once the page allows it; till then a click or key tries again. */
  private readonly start = (): void => {
    if (this.disposed || this.urls.length === 0) return;
    if (this.ctx.state === "suspended") void this.ctx.resume();
    if (!this.audio.paused) return;
    this.audio
      .play()
      .then(() => {
        window.removeEventListener("pointerdown", this.start);
        window.removeEventListener("keydown", this.start);
      })
      .catch(() => {
        // Not allowed yet: the next click or key press tries again.
      });
  };

  private readonly next = (): void => {
    this.index = nextSong(this.index, this.urls.length);
    this.audio.src = this.urls[this.index] ?? "";
    void this.audio.play().catch(() => undefined);
  };

  dispose(): void {
    this.disposed = true;
    window.removeEventListener("pointerdown", this.start);
    window.removeEventListener("keydown", this.start);
    this.audio.removeEventListener("ended", this.next);
    this.audio.pause();
    this.audio.removeAttribute("src");
    void this.ctx.close();
  }
}

/**
 * Plays the playlist while the panel is open, at `gain` (musicLevel). Without
 * Web Audio (old browsers, the tests) nothing plays.
 */
export function useMusic(assets: PanelAssets, gain: number): void {
  const music = useRef<Music | null>(null);
  // The latest of each, for the one start below: the host gives a new assets
  // object as its pictures load, which mustn't restart the song.
  const latest = useRef({ assets, gain });
  useEffect(() => {
    latest.current = { assets, gain };
    music.current?.setGain(gain);
  });
  useEffect(() => {
    if (typeof window === "undefined" || !("AudioContext" in window)) return;
    let stopped = false;
    Promise.all(PLAYLIST.map((key) => latest.current.assets.url(key)))
      .then((urls) => {
        if (!stopped) music.current = new Music(urls, latest.current.gain);
      })
      .catch(() => {
        // The songs can't be had: the game plays on without music.
      });
    return () => {
      stopped = true;
      music.current?.dispose();
      music.current = null;
    };
  }, []);
}
