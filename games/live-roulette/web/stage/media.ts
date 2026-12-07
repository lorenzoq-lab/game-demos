// Small helpers for driving <video> elements. Ported from roulette-demo's
// lib/media.ts.

export function fade(el: HTMLElement, opacity: 0 | 1, ms: number) {
  el.style.transition = ms ? `opacity ${ms}ms linear` : "none";
  el.style.opacity = String(opacity);
}

export function waitFor(el: HTMLElement, event: string, timeoutMs: number) {
  return new Promise<void>((resolve) => {
    const done = () => {
      window.clearTimeout(timer);
      el.removeEventListener(event, done);
      resolve();
    };
    const timer = window.setTimeout(done, timeoutMs);
    el.addEventListener(event, done, { once: true });
  });
}

/** Seeks and waits until that frame is ready to show. */
export async function seekTo(el: HTMLVideoElement, time: number) {
  if (el.readyState < HTMLMediaElement.HAVE_METADATA) {
    await waitFor(el, "loadedmetadata", 5000);
  }
  const atTime = Math.abs(el.currentTime - time) < 0.004;
  if (atTime && el.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) return;
  el.currentTime = time;
  await waitFor(el, "seeked", 5000);
}

/**
 * Resolves once playback presents a frame at or past `time`, or the video
 * ends, pauses, or stops presenting frames (hidden tabs don't).
 */
export function reachTime(el: HTMLVideoElement, time: number) {
  return new Promise<void>((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      el.removeEventListener("ended", finish);
      resolve();
    };
    const timer = window.setTimeout(
      finish,
      Math.max(0, time - el.currentTime) * 1000 + 3000
    );
    el.addEventListener("ended", finish);
    const step: VideoFrameRequestCallback = (_now, meta) => {
      if (done) return;
      if (meta.mediaTime >= time || el.paused) finish();
      else el.requestVideoFrameCallback(step);
    };
    el.requestVideoFrameCallback(step);
  });
}

/** Starts playback; falls back to muted if sound is blocked. Resolves false if it can't play. */
export async function startPlayback(el: HTMLVideoElement) {
  try {
    await el.play();
    return true;
  } catch {
    try {
      el.muted = true;
      await el.play();
      return true;
    } catch {
      return false;
    }
  }
}
