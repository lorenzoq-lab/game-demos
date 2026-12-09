"use client";
// The win effects slots-demo added over the reels and the cabinet: the
// three-reel impact and its payout ribbon, the lightning and halos of a four-
// or five-reel line, the Scatter and Bonus bursts (animated PNGs), the Big
// Win coin shower and the cabinet's win overlays (videos). All are cosmetic:
// a file that is missing or won't play is skipped, and the game goes on.
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import type { LineWin } from "../rules/slots";
import type { SymbolId } from "../rules/symbols";
import { symbolBurstNaturalDurationMs } from "./config";
import type { SymbolBurstCell, SymbolBurstEvent } from "./events";
import { cabinetOverlayKeys, coinShowerFor, symbolBurstKeys } from "./files";
import { fitAmountText } from "./format";
import { cellRect, layout } from "./layout";
import { useGameSession } from "./session";
import "./effects.css";

const motionQuery = "(prefers-reduced-motion: reduce)";
function subscribeMotion(changed: () => void) {
  const query = matchMedia(motionQuery);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
}
const reducedSnapshot = () => matchMedia(motionQuery).matches;

/** Whether the player asked for reduced motion: the effects then stay off. */
export function useReducedMotion(serverValue = false): boolean {
  return useSyncExternalStore(
    subscribeMotion,
    reducedSnapshot,
    () => serverValue
  );
}

/** A three-reel win's impact behind one winning symbol. */
export function ThreeReelImpact() {
  return (
    <span className="sprint-three-reel-impact" aria-hidden="true">
      <span className="sprint-three-reel-backlight" />
      <span className="sprint-three-reel-wave" />
      <span className="sprint-three-reel-wave sprint-three-reel-wave-second" />
      <span className="sprint-three-reel-grit" />
      <span className="sprint-three-reel-glint" />
    </span>
  );
}

const lightningWaves = [
  [
    [0, 13],
    [8, 10],
    [17, 15],
    [24, 14],
    [32, 6],
    [39, 4],
    [47, 9],
    [54, 7],
    [60, 13],
    [68, 18],
    [76, 12],
    [84, 16],
    [92, 10],
    [100, 13],
  ],
  [
    [0, 13],
    [8, 17],
    [16, 11],
    [23, 15],
    [32, 12],
    [39, 6],
    [46, 10],
    [54, 18],
    [62, 15],
    [70, 20],
    [78, 15],
    [86, 10],
    [94, 14],
    [100, 13],
  ],
] as const;

const lightningFrameOffsets = [
  [0, 0, 0, 0, 0, 0],
  [-1.5, -2, -0.5, 1.5, 2, 0.5],
  [1.25, 0.25, -1.5, -1.25, 0.25, 1.75],
] as const;

/** The flickering bolt along a four- or five-reel line. */
export function PaylineLightning({ win }: { win: LineWin }) {
  const cells = win.cells.map((cell) => cellRect(cell.reel, cell.row));
  const first = cells[0]!;
  const last = cells[cells.length - 1]!;
  const left = first.x + first.width * 0.36;
  const width = last.x + last.width * 0.64 - left;
  const centers = cells.map((cell) => cell.x + cell.width / 2 - left);
  const frames = lightningFrameOffsets.map((offsets) => {
    const points = centers.slice(1).flatMap((to, index) => {
      const from = centers[index]!;
      const wave = lightningWaves[index % lightningWaves.length]!;
      return (index === 0 ? wave : wave.slice(1)).map(([offset, y], point) => {
        // The joins stay under the symbols; only the bends between them move.
        const shift =
          offset === 0 || offset === 100
            ? 0
            : offsets[(point + index * 2) % offsets.length]!;
        return `${from + ((to - from) * offset) / 100},${y + shift}`;
      });
    });
    return ["0,13", ...points, `${width},13`].join(" ");
  });
  return (
    <svg
      className="sprint-long-payline-bolt"
      data-payline-bolt={win.lineId}
      aria-hidden="true"
      viewBox={`0 0 ${width} 24`}
      preserveAspectRatio="none"
      style={
        {
          left,
          width,
          top:
            (first.y + last.y) / 2 + first.height * (113.39 / 204.865 - 0.048),
          height: first.height * 0.16,
          "--long-payline-sweep": `${(cells.length - 2) * 90}ms`,
        } as CSSProperties
      }
    >
      {frames.map((points, frame) => (
        <g key={frame} className="sprint-long-payline-bolt-frame">
          <polyline points={points} />
          <polyline points={points} />
          <polyline points={points} />
        </g>
      ))}
    </svg>
  );
}

/** A line's payout: a ribbon across its cells with the amount in chips. */
export function PaylineWinEffects({ win }: { win: LineWin }) {
  const from = win.cells[0]!;
  const to = win.cells[win.cells.length - 1]!;
  const first = cellRect(from.reel, from.row);
  const last = cellRect(to.reel, to.row);
  const longer = win.count > 3;
  // The ribbon runs from 8% inside the first cell to 92% inside the last.
  const left = first.x + first.width * 0.08;
  const width = last.x + last.width * 0.92 - left;
  const top = (first.y + last.y) / 2 + first.height * (113.39 / 204.865);
  const { text, size } = fitAmountText(win.amount, {
    width: width * 0.88,
    maxSize: first.height * (85 / 204.865),
  });
  return (
    <div
      className="sprint-payline-win"
      data-three-reel-line={longer ? undefined : win.lineId}
      data-long-payline={longer ? win.lineId : undefined}
      data-long-payline-length={longer ? win.count : undefined}
      data-winning-line={win.lineId}
      style={
        {
          left,
          top,
          width,
          fontSize: first.height,
          "--long-payline-extra": win.count - 3,
        } as CSSProperties
      }
      aria-hidden="true"
    >
      <span
        className={`sprint-payline-ribbon${longer ? "" : " sprint-three-reel-ribbon"}`}
      />
      <span
        className={`sprint-payline-payout${longer ? "" : " sprint-three-reel-payout"}`}
        style={{ fontSize: size }}
        data-payline-amount={win.lineId}
      >
        {text}
      </span>
      {longer ? null : <span className="sprint-three-reel-payout-glint" />}
    </div>
  );
}

type UrlOf = (key: string) => Promise<string>;

// Each burst's file is fetched once. A fresh blob URL per spin gives each
// one its own decoder, so the animation plays from its first frame.
const downloads = new Map<string, Promise<Blob>>();
function download(url: UrlOf, symbol: SymbolId): Promise<Blob> {
  const key = symbolBurstKeys[symbol];
  let promise = downloads.get(key);
  if (!promise) {
    promise = url(key)
      .then((href) => fetch(href))
      .then((response) => {
        if (!response.ok) throw new Error("burst unavailable");
        return response.blob();
      })
      .catch((error: unknown) => {
        downloads.delete(key);
        throw error;
      });
    downloads.set(key, promise);
  }
  return promise;
}

/** Fetches the bursts a landing spin will need, while its reels still turn. */
export function prepareSymbolBursts(url: UrlOf, symbols: readonly SymbolId[]) {
  for (const symbol of new Set(symbols))
    void download(url, symbol).catch(() => {
      // Tried again when the spin is paid.
    });
}

type BurstProps = {
  event: SymbolBurstEvent;
  onStart: (cells: readonly SymbolBurstCell[]) => void;
  onComplete: () => void;
};

type Playback = {
  timer?: ReturnType<typeof setTimeout>;
  playing: boolean;
  finish: () => void;
};

function BurstGroup({ event, onStart, onComplete }: BurstProps) {
  const { url } = useGameSession();
  const [urls, setUrls] = useState<Partial<Record<SymbolId, string>>>({});
  const [done, setDone] = useState(false);
  const [playing, setPlaying] = useState(false);
  const loaded = useRef(new Set<string>());
  const failed = useRef(new Set<string>());
  const playback = useRef<Playback | null>(null);

  useEffect(() => {
    const localUrls: string[] = [];
    const run: Playback = {
      playing: false,
      finish() {
        if (playback.current !== run) return;
        playback.current = null;
        clearTimeout(run.timer);
        setDone(true);
        onComplete();
      },
    };
    playback.current = run;
    // A stalled file never holds up the rest of the result.
    run.timer = setTimeout(() => {
      if (!run.playing) run.finish();
    }, symbolBurstNaturalDurationMs);
    const symbols = [...new Set(event.cells.map((cell) => cell.symbol))];
    void Promise.all(
      symbols.map(async (symbol) => {
        try {
          return { symbol, blob: await download(url, symbol) };
        } catch {
          return null;
        }
      })
    ).then((results) => {
      if (playback.current !== run) return;
      const next: Partial<Record<SymbolId, string>> = {};
      for (const result of results) {
        if (!result) continue;
        const href = URL.createObjectURL(result.blob);
        localUrls.push(href);
        next[result.symbol] = href;
      }
      setUrls(next);
      if (!localUrls.length) run.finish();
    });
    return () => {
      if (playback.current === run) playback.current = null;
      clearTimeout(run.timer);
      localUrls.forEach((href) => URL.revokeObjectURL(href));
    };
  }, [event, onComplete, url]);

  function ready(position: string) {
    const run = playback.current;
    if (!run || run.playing) return;
    loaded.current.add(position);
    const count = event.cells.filter((cell) => urls[cell.symbol]).length;
    if (loaded.current.size !== count) return;
    const readyCells = event.cells.filter(
      (cell) =>
        urls[cell.symbol] && !failed.current.has(`${cell.reel}:${cell.row}`)
    );
    if (!readyCells.length) {
      run.finish();
      return;
    }
    clearTimeout(run.timer);
    run.playing = true;
    setPlaying(true);
    onStart(readyCells);
    // An animated PNG says nothing when it ends: time it.
    run.timer = setTimeout(run.finish, symbolBurstNaturalDurationMs);
  }

  if (done) return null;
  return (
    <div
      className="symbol-bursts"
      aria-hidden="true"
      data-burst-spin={event.spinId}
      data-playing={playing}
    >
      {event.cells.map(({ reel, row, symbol }) => {
        const src = urls[symbol];
        if (!src) return null;
        const slot = layout.slots[reel]!;
        const position = `${reel}:${row}`;
        return (
          <div
            className="symbol-burst-cell"
            key={position}
            data-burst-cell={position}
            data-burst-symbol={symbol}
            style={{
              left: slot.x,
              top: slot.y + (row * slot.height) / 3,
              width: slot.width,
              height: slot.height / 3,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- an APNG blob URL, restarted per burst: next/image has nothing to optimise */}
            <img
              src={src}
              alt=""
              draggable={false}
              onLoad={() => ready(position)}
              onError={(e) => {
                e.currentTarget.hidden = true;
                failed.current.add(position);
                ready(position);
              }}
            />
          </div>
        );
      })}
    </div>
  );
}

/** One spin's bursts, played once; `onComplete` when they have finished. */
export function SymbolBursts({ event, onStart, onComplete }: BurstProps) {
  return event.cells.length ? (
    <BurstGroup
      key={event.spinId}
      event={event}
      onStart={onStart}
      onComplete={onComplete}
    />
  ) : null;
}

function CoinVideo({
  src,
  eventId,
  active,
}: {
  src: string;
  eventId: object | number;
  active: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  useLayoutEffect(() => {
    const element = video.current;
    if (!element || !active) return;
    let stale = false;
    element.hidden = false;
    if (element.getAttribute("src") !== src) element.src = src;
    element.currentTime = 0;
    void element.play().catch(() => {
      if (!stale) element.hidden = true;
    });
    return () => {
      stale = true;
    };
  }, [src, eventId, active]);
  useEffect(() => {
    const element = video.current;
    return () => {
      if (!element) return;
      element.pause();
      element.removeAttribute("src");
      element.load();
    };
  }, []);
  return (
    <video
      ref={video}
      src={src}
      muted
      loop
      playsInline
      preload="auto"
      disablePictureInPicture
      onError={(event) => {
        event.currentTarget.hidden = true;
      }}
    />
  );
}

/** The Big Win coin shower over the whole viewport; it fades for 500 ms. */
export function BigWinCoins({
  active,
  eventId,
  onVideoVisibility,
}: {
  active: boolean;
  eventId: object | number;
  onVideoVisibility?: (visible: boolean) => void;
}) {
  const { url } = useGameSession();
  const anchor = useRef<HTMLDivElement>(null);
  const [key, setKey] = useState<string>();
  const [src, setSrc] = useState<string>();
  const [previous, setPrevious] = useState(active);
  const [retained, setRetained] = useState(active);
  const reduced = useReducedMotion(true);
  if (previous !== active) {
    setPrevious(active);
    if (active) setRetained(true);
  }

  useLayoutEffect(() => {
    const viewport = anchor.current?.closest(".game-viewport");
    if (!viewport) return;
    const measure = () => {
      const { width, height } = viewport.getBoundingClientRect();
      if (width > 0 && height > 0) setKey(coinShowerFor(width, height));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!key) return;
    let stale = false;
    void url(key).then(
      (href) => {
        if (!stale) setSrc(href);
      },
      () => {
        // No coin shower; the Big Win still shows.
      }
    );
    return () => {
      stale = true;
    };
  }, [key, url]);
  useEffect(() => {
    if (active) return;
    const timer = window.setTimeout(() => setRetained(false), 500);
    return () => window.clearTimeout(timer);
  }, [active]);

  const showVideo = !reduced && (active || retained) && src !== undefined;
  useLayoutEffect(() => {
    onVideoVisibility?.(showVideo);
  }, [onVideoVisibility, showVideo]);

  return (
    <div
      ref={anchor}
      className="big-win-coins"
      data-active={active && !reduced}
      aria-hidden="true"
    >
      {showVideo ? (
        <CoinVideo src={src} eventId={eventId} active={active} />
      ) : null}
    </div>
  );
}

/** Whether the video's alpha came through: its reel window is transparent. */
function hasTransparentReelWindow(video: HTMLVideoElement): boolean {
  const sample = document.createElement("canvas");
  sample.width = 1;
  sample.height = 1;
  const context = sample.getContext("2d");
  if (!context) return false;
  try {
    context.drawImage(
      video,
      video.videoWidth / 2,
      video.videoHeight / 2,
      1,
      1,
      0,
      0,
      1,
      1
    );
    return context.getImageData(0, 0, 1, 1).data[3] === 0;
  } catch {
    return false;
  }
}

/** The cabinet's lights for a win or a Big Win, on the cabinet's canvas. */
export function CabinetWinOverlay({
  kind,
}: {
  kind: keyof typeof cabinetOverlayKeys;
}) {
  const { url } = useGameSession();
  const reduced = useReducedMotion();
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (reduced || !video) return;
    let disposed = false;
    const release = () => {
      video.hidden = true;
      video.pause();
      if (!video.hasAttribute("src")) return;
      video.removeAttribute("src");
      video.load();
    };
    const start = () => {
      // Some browsers decode VP9 without its alpha: then show nothing.
      if (!hasTransparentReelWindow(video)) {
        release();
        return;
      }
      video.hidden = false;
      void video.play().catch(() => {
        if (!disposed) release();
      });
    };
    video.addEventListener("loadeddata", start, { once: true });
    video.addEventListener("error", release, { once: true });
    void url(cabinetOverlayKeys[kind]).then(
      (href) => {
        if (!disposed) video.src = href;
      },
      () => release()
    );
    return () => {
      disposed = true;
      video.removeEventListener("loadeddata", start);
      video.removeEventListener("error", release);
      release();
    };
  }, [kind, reduced, url]);

  if (reduced) return null;
  return (
    <video
      ref={ref}
      className="pointer-events-none absolute inset-0 size-full object-fill"
      data-cabinet-win-overlay={kind}
      aria-hidden="true"
      hidden
      muted
      loop
      playsInline
      preload="auto"
      disablePictureInPicture
    />
  );
}
