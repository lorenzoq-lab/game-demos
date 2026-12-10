"use client";
// Elements Duel's pictures: the pieces lifted from the design
// (assets/files.ts), reached through the host's assets by key. Until a
// picture has loaded (or if it can't be), the panel shows its text instead.
import type { PanelAssets } from "@game-demos/shared/panel";
import { ART, type ArtName } from "../assets/files";
import type { Card } from "../rules/cards";
import type { Tint } from "./look";

export type ArtUrl = (name: ArtName) => string | null;

export const artUrls =
  (assets: PanelAssets): ArtUrl =>
  (name) =>
    assets.file(ART[name]);

/** The hands as Elements Duel draws them: rock, paper and scissors play as fire, water and grass. */
export const ELEMENT: Record<
  Card,
  { icon: ArtName; iconBig: ArtName; tint: Tint }
> = {
  rock: { icon: "iconFire", iconBig: "iconFireBig", tint: "fire" },
  paper: { icon: "iconWater", iconBig: "iconWaterBig", tint: "water" },
  scissors: { icon: "iconGrass", iconBig: "iconGrassBig", tint: "grass" },
};

/** A picture, or nothing until it has loaded. */
export function Art({
  url,
  alt = "",
  className = "",
}: {
  url: string | null;
  alt?: string;
  className?: string;
}) {
  if (!url) return alt ? <span className={className}>{alt}</span> : null;
  // eslint-disable-next-line @next/next/no-img-element -- the host hands out cached object URLs
  return <img src={url} alt={alt} className={className} draggable={false} />;
}

/** Big outlined lettering, as on the design's ribbons and buttons. */
export const lettering =
  "font-display font-black uppercase tracking-wide text-text [text-shadow:0_2px_0_var(--game-ink),0_0_3px_var(--game-ink),0_0_1px_var(--game-ink)]";

/** Gold lettering: the panels' titles and figures. */
export const gold =
  "font-display font-black text-(color:--game-gold) [text-shadow:0_2px_0_var(--game-ink),0_0_2px_var(--game-ink)]";

/** A number as the design shows it: with thousands separators. */
export const amount = (n: number): string => n.toLocaleString("en-US");
