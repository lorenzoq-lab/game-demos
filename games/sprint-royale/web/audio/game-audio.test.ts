// @vitest-environment jsdom
// The audio session against a recording adapter, after slots-demo's audio
// tests: the welcome screen keeps it silent until Play, and Free Spins music
// returns to the main loop once, whether the feature completes or is skipped.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const calls: unknown[][] = [];

vi.mock("./adapter", () => ({
  AUDIO_IDS: ["ui-click", "music-main-loop-v2", "music-free-spins-loop"],
  SprintRoyaleAudio: class {
    muted = false;
    needsGesture = true;
    ctx: (EventTarget & { state?: string }) | null = null;
    unlock(fromGesture: boolean) {
      calls.push(["unlock", fromGesture]);
      this.ctx ??= new EventTarget();
      this.ctx.state = "running";
      this.needsGesture = false;
      return Promise.resolve(true);
    }
    load() {
      calls.push(["load"]);
      return Promise.resolve(true);
    }
    mute(value: boolean) {
      this.muted = value;
      return value;
    }
    prefetch() {
      calls.push(["prefetch"]);
    }
    play(id: string) {
      calls.push(["play", id]);
      return Promise.resolve(true);
    }
    startMusic(id: string) {
      calls.push(["startMusic", id]);
      return Promise.resolve(true);
    }
    stopMusic() {}
    startSpin() {
      return Promise.resolve(true);
    }
    stopSpin() {}
    stopReel() {
      return Promise.resolve(true);
    }
    celebrate(kind: string) {
      calls.push(["celebrate", kind]);
      return Promise.resolve(true);
    }
    clearGameplaySounds() {}
    pause() {}
    destroy() {
      return Promise.resolve();
    }
  },
}));

const { createGameAudio } = await import("./game-audio");

const source = () => Promise.resolve(new ArrayBuffer(0));
const settle = async () => {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
};

beforeEach(() => {
  calls.length = 0;
  localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
});

async function started() {
  const audio = createGameAudio(source, { deferPlayback: true });
  audio.mount();
  audio.startFromGesture();
  await settle();
  calls.length = 0;
  return audio;
}

describe("game audio", () => {
  it("stays silent behind the welcome screen until Play", async () => {
    const audio = createGameAudio(source, { deferPlayback: true });
    audio.mount();
    audio.prefetchEssential();
    await settle();
    expect(calls).toEqual([["prefetch"]]);
    expect(audio.getSnapshot().status).toBe("locked");

    audio.startFromGesture();
    await settle();
    expect(calls).toContainEqual(["unlock", true]);
    expect(calls).toContainEqual(["startMusic", "music-main-loop-v2"]);
    expect(audio.getSnapshot().status).toBe("ready");
    audio.dispose();
  });

  it("returns to the main music once when the tutorial skips Free Spins", async () => {
    const audio = await started();
    audio.handleEvent({
      type: "free-spins-phase",
      featureId: 1,
      phase: "started",
    });
    const skipped = {
      type: "free-spins-phase",
      featureId: 1,
      phase: "skipped",
    } as const;
    audio.handleEvent(skipped);
    audio.handleEvent(skipped);
    expect(calls).toEqual([
      ["startMusic", "music-free-spins-loop"],
      ["startMusic", "music-main-loop-v2"],
    ]);
    audio.dispose();
  });

  it("plays the feature's end once, then the main music, when Free Spins complete", async () => {
    const audio = await started();
    for (const phase of ["started", "completed", "completed", "ended"] as const)
      audio.handleEvent({ type: "free-spins-phase", featureId: 2, phase });
    expect(calls).toEqual([
      ["startMusic", "music-free-spins-loop"],
      ["celebrate", "feature_end"],
      ["startMusic", "music-main-loop-v2"],
    ]);
    audio.dispose();
  });
});
