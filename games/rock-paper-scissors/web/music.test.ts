// The background music: its songs are the game's keys, played in order round
// again, at a level that follows the volume bar and the mute button.
import { describe, expect, it } from "vitest";
import { rockPaperScissorsAssetKeys } from "../assets/keys";
import { musicLevel, nextSong, PLAYLIST } from "./music";

describe("the background music", () => {
  it("plays songs the game lists, streamed rather than preloaded", () => {
    expect(PLAYLIST.length).toBeGreaterThan(0);
    for (const key of PLAYLIST) {
      expect(rockPaperScissorsAssetKeys).toContain(key);
      expect(key).toMatch(/^music\/.+\.mp3$/);
    }
  });

  it("goes round the playlist in order", () => {
    expect(nextSong(0, 1)).toBe(0);
    expect(nextSong(0, 3)).toBe(1);
    expect(nextSong(2, 3)).toBe(0);
    expect(nextSong(0, 0)).toBe(0);
  });

  it("is silent muted or at 0, full at 100, and even to the ear between", () => {
    expect(musicLevel(80, true)).toBe(0);
    expect(musicLevel(0, false)).toBe(0);
    expect(musicLevel(100, false)).toBe(1);
    expect(musicLevel(50, false)).toBeCloseTo(0.25);
    expect(musicLevel(150, false)).toBe(1);
  });
});
