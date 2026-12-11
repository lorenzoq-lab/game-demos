"use client";
// Bato Bato Pick's pictures: the pieces lifted from the design
// (assets/files.ts), reached through the host's assets by key, and the
// lettering styles that go with them. Until a picture has loaded (or if it
// can't be), the panel shows its text instead.
import type { CSSProperties } from "react";
import type { PanelAssets } from "@game-demos/shared/panel";
import { ART, type ArtName } from "../assets/files";
import type { Card } from "../rules/cards";

export type ArtUrl = (name: ArtName) => string | null;

export const artUrls =
  (assets: PanelAssets): ArtUrl =>
  (name) =>
    assets.file(ART[name]);

/**
 * The hands as Bato Bato Pick draws them: rock, paper and scissors play as
 * the Tikbalang (bato), the Manananggal (papel) and the Aswang (gunting).
 * Each has its portrait, its head (Game History) and its hand pictogram.
 */
export const FIGHTER: Record<
  Card,
  { portrait: ArtName; head: ArtName; hand: ArtName }
> = {
  rock: {
    portrait: "fighterTikbalang",
    head: "headTikbalang",
    hand: "handBato",
  },
  paper: {
    portrait: "fighterManananggal",
    head: "headManananggal",
    hand: "handPapel",
  },
  scissors: {
    portrait: "fighterAswang",
    head: "headAswang",
    hand: "handGunting",
  },
};

/** The fighters in the design's order: Aswang, Manananggal, Tikbalang. */
export const FIGHTERS_SHOWN: readonly Card[] = ["scissors", "paper", "rock"];

/** A picture, or its text until it has loaded. */
export function Art({
  url,
  alt = "",
  className = "",
  style,
}: {
  url: string | null;
  alt?: string;
  className?: string;
  style?: CSSProperties;
}) {
  if (!url)
    return alt ? (
      <span className={className} style={style}>
        {alt}
      </span>
    ) : null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- the host hands out cached object URLs
    <img
      src={url}
      alt={alt}
      className={className}
      style={style}
      draggable={false}
    />
  );
}

/** The display face's capitals, bold. */
const CAPITALS = "font-display font-bold uppercase tracking-wide";

/** Carved capitals: with a dark edge to lift them. */
const CARVED = `${CAPITALS} [text-shadow:0_2px_2px_var(--game-ink),0_0_1px_var(--game-ink)]`;

/** Cream carved capitals: names, badges, buttons. */
export const lettering = `${CARVED} text-text`;

/** Pale gold carved capitals: labels, subtitles, the fighters' tab. */
export const paleGold = `${CARVED} text-(color:--game-gold-light)`;

/**
 * Pale gold carved capitals straight on the background picture: with a soft
 * dark halo round the edge, so they read wherever its moon falls.
 */
export const paleGoldOnScene = `${CAPITALS} [text-shadow:0_0_0.5em_var(--game-ink),0_0_0.25em_var(--game-ink),0_2px_2px_var(--game-ink)] text-(color:--game-gold-light)`;

/**
 * Gold engraved lettering, as on the design's titles: a gold gradient
 * clipped to the letters, with a drop shadow to lift them off the stone.
 */
export const gold =
  "font-display font-bold bg-[linear-gradient(180deg,var(--game-gold-light)_10%,var(--game-gold)_52%,var(--game-gold-low)_95%)] bg-clip-text text-transparent drop-shadow-[0_2px_1px_var(--game-ink)]";

/** A number as the design shows it: with thousands separators. */
export const amount = (n: number): string => n.toLocaleString("en-US");

/** The balance as the design shows it: thousands separators and two decimals. */
export const balanceAmount = (n: number): string =>
  n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
