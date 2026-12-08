"use client";
// The panel's assets (PanelProps.assets): loads the game's preloaded keys (with
// the table's skin's swaps) and the files the skin puts in its art slots and
// sound cues as soon as the table opens, and hands out their URLs once loaded.
// Other files are read by key on demand.
import { useEffect, useMemo, useState } from "react";
import type { PanelAssets } from "@game-demos/shared/panel";
import { gameMedia, MediaError, type HostedMedia } from "./media";

const message = (err: unknown): string => {
  const text = err instanceof Error ? err.message : String(err);
  console.error(`Media: ${text}`);
  return text;
};

const warned = new Set<string>();

/** A panel asked file() for a key its game doesn't preload: a bug, said once. */
const notPreloaded = (key: string): void => {
  if (warned.has(key)) return;
  warned.add(key);
  console.error(`Media: ${key} is not in the game's preload list`);
};

const noAssets = (): Promise<never> =>
  Promise.reject(new MediaError("this game has no asset keys"));

export function useAssets(media: HostedMedia | null): PanelAssets {
  const [urls, setUrls] = useState<Readonly<Record<string, string>>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const reader = useMemo(() => (media ? gameMedia(media) : null), [media]);

  useEffect(() => {
    if (!media || !reader) return;
    let stopped = false;
    const wanted = new Set([
      ...media.preload.map((key) => media.files[key] ?? key),
      ...Object.values(media.art),
      ...Object.values(media.sounds),
    ]);
    reader.manifest().then(
      () => {
        for (const key of wanted) {
          reader.url(key).then(
            (url) => {
              if (!stopped) setUrls((prev) => ({ ...prev, [key]: url }));
            },
            (err: unknown) => {
              if (!stopped) setProblem(message(err));
            }
          );
        }
      },
      (err: unknown) => {
        if (!stopped) setProblem(message(err));
      }
    );
    return () => {
      stopped = true;
    };
  }, [media, reader]);

  return useMemo<PanelAssets>(
    () => ({
      file: (key) => {
        if (!media?.preload.includes(key)) {
          notPreloaded(key);
          return null;
        }
        return urls[media.files[key] ?? key] ?? null;
      },
      art: (slot) => {
        const key = media?.art[slot];
        return key ? (urls[key] ?? null) : null;
      },
      sound: (cue) => {
        const key = media?.sounds[cue];
        return key ? (urls[key] ?? null) : null;
      },
      url: (key) => (reader ? reader.streamUrl(key) : noAssets()),
      bytes: (key) => (reader ? reader.bytes(key) : noAssets()),
      problem,
    }),
    [media, reader, urls, problem]
  );
}
