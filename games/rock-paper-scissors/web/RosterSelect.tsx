"use client";
// Bato Bato Pick's Roster Select: the first thing a visitor sees, before the
// seat page. Five tables of the mythological creatures (Mga Nilalang), each a
// stake tier with its own trio playing bato, papel and gunting, after the
// designer's roster mockup. Forest & Shadows (Baryo Night) is the village,
// with its Tikbalang, Manananggal and Aswang; Deep Waters (Karagatan) is the
// sea, with its Bakunawa, Sirena and Siyokoy, in the deep-waters skin;
// Nightmares & Hexes (Kadiliman) the cursed hamlet, with its Sarangay, Batibat
// and Sigbin, in the nightmares-hexes skin; Visayan Terrors (Kabisayaan) the
// jungle, with its Bungisngis, Mangkukulam and Wakwak, in the visayan-terrors
// skin; Visayan Pantheon (Kaptan's Court, 6,000 and up, no limit) the gods,
// with Kaptan, Magwayen and Sidapa, in the visayan-pantheon skin. A tier
// without art would show each creature's initial, as coming soon.
// Each creature is drawn by its own portrait and named by its own key, so a
// skin that swaps the fighters leaves the roster alone. The stake ranges are
// labels only for now: the rules don't use them yet. The tier the player is
// at comes selected, and locking it in opens its seat page; locking the other
// opens that tier's table (through the host), or, where the host can't move
// the player between tables, the other shows as coming soon.
import { useState, type CSSProperties } from "react";
import type { ArtName } from "../assets/files";
import { beats, type Card } from "../rules/cards";
import { isTier, type Tier } from "../rules/tables";
import {
  Art,
  balanceAmount,
  FIGHTER,
  gold,
  lettering,
  paleGold,
  type ArtUrl,
} from "./art";
import {
  c,
  Glass,
  mix,
  PlaceBetFace,
  Ribbon,
  StoneBar,
  tierGlow,
} from "./look";
import type { T } from "./shapes";

/** The order a table's trio is shown in: bato, papel, gunting. */
const TRIO_ORDER: readonly Card[] = ["rock", "paper", "scissors"];

interface Creature {
  /** Its name's wording key. */
  name: string;
  /** Its portrait, where the designer has drawn it. */
  portrait: ArtName | null;
}

export interface RosterTable {
  id: Tier;
  /** Its stake range in chips: under `max` when `min` is 0, no limit when `max` is null. */
  min: number;
  max: number | null;
  /** It has tables (Tier); the others are coming soon. */
  open: boolean;
  /** Who plays each hand. */
  trio: Readonly<Record<Card, Creature>>;
}

const creature = (name: string, portrait: ArtName | null = null): Creature => ({
  name: `rock-paper-scissors.roster.creature.${name}`,
  portrait,
});

/** The five tables, in ascending stakes (the mockup's top row, and the gods). */
export const ROSTER: readonly RosterTable[] = [
  {
    id: "forest",
    min: 0,
    max: 500,
    open: true,
    trio: {
      rock: creature("tikbalang", "rosterTikbalang"),
      paper: creature("manananggal", "rosterManananggal"),
      scissors: creature("aswang", "rosterAswang"),
    },
  },
  {
    id: "water",
    min: 500,
    max: 1_500,
    open: true,
    trio: {
      rock: creature("bakunawa", "rosterBakunawa"),
      paper: creature("sirena", "rosterSirena"),
      scissors: creature("siyokoy", "rosterSiyokoy"),
    },
  },
  {
    id: "hex",
    min: 1_500,
    max: 3_000,
    open: true,
    trio: {
      rock: creature("sarangay", "rosterSarangay"),
      paper: creature("batibat", "rosterBatibat"),
      scissors: creature("sigbin", "rosterSigbin"),
    },
  },
  {
    id: "visayan",
    min: 3_000,
    max: 6_000,
    open: true,
    trio: {
      rock: creature("bungisngis", "rosterBungisngis"),
      paper: creature("mangkukulam", "rosterMangkukulam"),
      scissors: creature("wakwak", "rosterWakwak"),
    },
  },
  {
    id: "pantheon",
    min: 6_000,
    max: null,
    open: true,
    trio: {
      rock: creature("kaptan", "rosterKaptan"),
      paper: creature("magwayen", "rosterMagwayen"),
      scissors: creature("sidapa", "rosterSidapa"),
    },
  },
];

/** Who beats whom round the trio, from bato: "A > B > C > A". */
export function cycleOf(table: RosterTable, t: T): string {
  const order: Card[] = ["rock"];
  while (order.length < 3) {
    const last = order[order.length - 1]!;
    order.push(TRIO_ORDER.find((card) => beats(last, card))!);
  }
  return [...order, "rock" as Card]
    .map((card) => t(table.trio[card].name))
    .join(" > ");
}

/**
 * A roster's stakes as a badge in its own glow (skins/glows.ts, as every
 * skin carries each roster's): its ember lettering, glowing, on its molten.
 */
function stakeBadge(id: Tier): CSSProperties {
  const glow = (slot: string) => `${id}-${slot}`;
  return {
    color: c(glow("ember-hot")),
    background: `linear-gradient(180deg, ${mix(glow("molten"), 60)}, ${mix(glow("molten-deep"), 92)})`,
    boxShadow: [
      `0 0 0 1px ${c("ink")}`,
      `inset 0 0 0 1px ${mix(glow("ember"), 85)}`,
      `inset 0 1px 0 ${mix("shine", 22)}`,
      `0 0 10px ${mix(glow("ember"), 45)}`,
    ].join(", "),
    textShadow: `0 0 6px ${mix(glow("ember"), 85)}, 0 1px 1px ${c("ink")}`,
  };
}

/** A table's frame: its tier's colour over the glass; selected, lit gold. */
function frame(id: RosterTable["id"], lit: boolean) {
  return {
    background: [
      `linear-gradient(180deg, ${mix("shine", 8)} 0%, transparent 30%)`,
      `linear-gradient(180deg, ${mix(id, 62)} 0%, ${mix(`${id}-deep`, 82)} 100%)`,
    ].join(", "),
    backdropFilter: "blur(5px) saturate(150%)",
    WebkitBackdropFilter: "blur(5px) saturate(150%)",
    boxShadow: [
      lit ? `0 0 24px ${mix("gold", 55)}` : null,
      `0 0 0 1px ${c("ink")}`,
      `inset 0 0 0 1.5px ${lit ? c("gold") : mix(id, 95)}`,
      `inset 0 1px 0 ${mix("shine", 25)}`,
      lit ? `inset 0 0 20px ${mix("gold", 28)}` : null,
      `0 12px 24px ${mix("ink", 50)}`,
    ]
      .filter(Boolean)
      .join(", "),
  };
}

/** One of a table's trio: its portrait (or initial), name and hand. */
function CreatureCard({
  table,
  card,
  art,
  t,
}: {
  table: RosterTable;
  card: Card;
  art: ArtUrl;
  t: T;
}) {
  const who = table.trio[card];
  const name = t(who.name);
  const url = who.portrait ? art(who.portrait) : null;
  return (
    <span
      className="flex min-w-0 flex-col overflow-hidden rounded-md"
      style={{
        boxShadow: `0 0 0 1px ${c("ink")}, inset 0 0 0 1px ${mix("gold-low", 80)}, 0 4px 8px ${mix("ink", 55)}`,
        background: `linear-gradient(180deg, ${mix(`${table.id}-deep`, 90)}, ${mix("ink", 90)})`,
      }}
      data-testid={`rock-paper-scissors.roster.${table.id}.${card}`}
    >
      <span
        className="relative block aspect-[4/5] overflow-hidden"
        style={{
          background: `radial-gradient(70% 60% at 50% 40%, ${mix(table.id, 70)}, ${mix(`${table.id}-deep`, 95)})`,
        }}
      >
        {url ? (
          <Art
            url={url}
            className="absolute inset-0 size-full object-cover select-none"
          />
        ) : (
          <span
            aria-hidden="true"
            className={`${gold} absolute inset-0 flex items-center justify-center text-4xl opacity-60`}
          >
            {name.charAt(0)}
          </span>
        )}
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-1/3"
          style={{
            background: `linear-gradient(180deg, transparent, ${mix("ink", 85)})`,
          }}
        />
      </span>
      <span className="flex flex-col items-center gap-0.5 px-1 pt-1 pb-1.5 text-center">
        <span
          className={`${lettering} w-full truncate text-[0.6rem] leading-tight tracking-normal sm:text-[0.68rem]`}
        >
          {name}
        </span>
        <span className="flex items-center gap-1">
          <Art
            url={art(FIGHTER[card].hand)}
            className="h-3 w-auto shrink-0 sm:h-3.5"
          />
          <span className={`${paleGold} text-[0.55rem] sm:text-[0.62rem]`}>
            {t(`rock-paper-scissors.card.${card}.hand`)}
          </span>
        </span>
      </span>
    </span>
  );
}

/** A table: its banner, its trio and who beats whom. */
function TableCard({
  table,
  playable,
  selected,
  onSelect,
  art,
  t,
}: {
  table: RosterTable;
  /** It can be locked in from here; else it shows as coming soon. */
  playable: boolean;
  selected: boolean;
  onSelect: () => void;
  art: ArtUrl;
  t: T;
}) {
  const place = t(`rock-paper-scissors.roster.place.${table.id}`);
  const stakes =
    table.max === null
      ? t("rock-paper-scissors.roster.stakes.over", {
          min: balanceAmount(table.min),
        })
      : table.min === 0
        ? t("rock-paper-scissors.roster.stakes.under", {
            max: balanceAmount(table.max),
          })
        : t("rock-paper-scissors.roster.stakes.range", {
            min: balanceAmount(table.min),
            max: balanceAmount(table.max),
          });
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={!playable}
      onClick={onSelect}
      className="group relative flex w-full flex-col items-stretch gap-3 rounded-[0.9rem] px-3 pt-2 pb-3 text-left transition-[translate,filter] enabled:hover:-translate-y-0.5 enabled:hover:brightness-110 disabled:cursor-not-allowed"
      style={frame(table.id, selected)}
      data-testid={`rock-paper-scissors.roster.${table.id}`}
    >
      <Ribbon
        glass
        lit={selected}
        className="-mx-1 flex-col py-1.5 text-center"
      >
        <span className={`${lettering} text-sm leading-tight sm:text-base`}>
          {t(`rock-paper-scissors.roster.table.${table.id}`)}
        </span>
        <span className="mt-0.5 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5">
          <span className="font-body text-[0.7rem] leading-tight text-text [text-shadow:0_1px_1px_var(--game-ink)] sm:text-xs">
            {place}
          </span>
          <span
            className="rounded-full px-2 py-px font-display text-[0.66rem] leading-tight font-bold tracking-wide whitespace-nowrap sm:text-[0.72rem]"
            style={stakeBadge(table.id)}
            data-testid={`rock-paper-scissors.roster.${table.id}.stakes`}
          >
            {stakes}
          </span>
        </span>
      </Ribbon>
      <span
        className={`relative grid grid-cols-3 gap-1.5 ${playable ? "" : "brightness-[0.55] grayscale-[0.5]"}`}
      >
        {TRIO_ORDER.map((card) => (
          <CreatureCard key={card} table={table} card={card} art={art} t={t} />
        ))}
      </span>
      {playable ? null : (
        <span
          className={`${lettering} absolute top-1/2 left-1/2 -translate-x-1/2 rounded-full px-4 py-1 text-xs whitespace-nowrap`}
          style={{
            background: mix("ink", 78),
            boxShadow: `inset 0 0 0 1px ${mix("gold-low", 90)}`,
          }}
          data-testid={`rock-paper-scissors.roster.${table.id}.soon`}
        >
          {t("rock-paper-scissors.roster.soon")}
        </span>
      )}
      <span className="text-center font-body text-xs text-text [text-shadow:0_1px_2px_var(--game-ink)] sm:text-sm">
        {cycleOf(table, t)}
      </span>
    </button>
  );
}

/** A small glass tab or control, as on the mockup's bars. */
const control =
  "relative isolate inline-flex min-h-10 items-center justify-center rounded-md px-3 font-display text-xs font-bold tracking-wide text-text uppercase [text-shadow:0_1px_1px_var(--game-ink)] transition enabled:hover:brightness-125 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm";

const controlLook = (lit: boolean) => ({
  background: `linear-gradient(180deg, ${mix("stone-hi", 80)}, ${mix("stone", 88)})`,
  boxShadow: [
    `0 0 0 1px ${c("ink")}`,
    `inset 0 0 0 1px ${lit ? c("gold") : mix("steel-low", 90)}`,
    `inset 0 1px 0 ${mix("steel", 60)}`,
    `0 3px 6px ${mix("ink", 60)}`,
  ].join(", "),
});

type Filter = "all" | "open";

/**
 * Whether a tier can be locked in from `current`: one with tables, and this
 * one or, where the host can move the player between tables, another.
 */
export const playableFrom =
  (current: Tier, canTravel: boolean) =>
  (table: RosterTable): boolean =>
    table.open && (table.id === current || canTravel);

export function RosterSelect({
  current,
  canTravel,
  selected,
  onSelect,
  onEnter,
  art,
  t,
}: {
  /** The tier of the table the player is at. */
  current: Tier;
  /** The host can open another of the game's tables. */
  canTravel: boolean;
  /** The tier selected, the panel's, so its background can follow it. */
  selected: RosterTable["id"];
  onSelect: (tier: RosterTable["id"]) => void;
  /** The tier locked in: only a playable one. */
  onEnter: (tier: Tier) => void;
  art: ArtUrl;
  t: T;
}) {
  const playable = playableFrom(current, canTravel);
  const [ascending, setAscending] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");
  const shown = ROSTER.filter((x) => filter === "all" || playable(x)).sort(
    (a, b) => (ascending ? a.min - b.min : b.min - a.min)
  );
  const chosen = ROSTER.find((x) => x.id === selected)!;
  // Lock Selection burns in the selected tier's glow, as its Place Bet does.
  const glowTier: Tier = isTier(selected) ? selected : current;
  const line = (dir: string) => (
    <span
      aria-hidden="true"
      className="h-px flex-1"
      style={{
        background: `linear-gradient(${dir}, transparent, ${c("gold-low")} 40%, ${c("gold")})`,
      }}
    />
  );

  return (
    <div
      className="flex flex-col gap-4"
      data-testid="rock-paper-scissors.roster"
    >
      <Glass as="section" ornate className="flex flex-col gap-4 p-3 sm:p-5">
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span
            className={`${control} pointer-events-none`}
            style={controlLook(true)}
          >
            {t("rock-paper-scissors.roster.tab.all", { count: ROSTER.length })}
          </span>
          <span
            className={`${control} pointer-events-none`}
            style={controlLook(false)}
          >
            {t("rock-paper-scissors.roster.tab.creatures")}
          </span>
        </div>
        <div className="flex items-center gap-3">
          {line("90deg")}
          <h2
            className={`${gold} text-center text-base tracking-wide uppercase sm:text-xl`}
          >
            {t("rock-paper-scissors.roster.section.creatures")}
          </h2>
          {line("270deg")}
        </div>
        {/* four to a row at most, a short last row centred */}
        <div className="flex flex-wrap justify-center gap-4">
          {shown.map((table) => (
            <div
              key={table.id}
              className="flex w-full sm:w-[calc((100%-1rem)/2)] xl:w-[calc((100%-3rem)/4)]"
            >
              <TableCard
                table={table}
                playable={playable(table)}
                selected={table.id === selected}
                onSelect={() => onSelect(table.id)}
                art={art}
                t={t}
              />
            </div>
          ))}
        </div>
      </Glass>

      <div className="flex flex-col items-stretch gap-3 lg:flex-row lg:items-center">
        <StoneBar className="flex min-h-20 flex-1 flex-wrap items-center justify-center gap-x-4 gap-y-2 px-8 py-3 sm:px-10 xl:justify-between">
          <span className={`${lettering} text-base xl:text-lg`}>
            {t("rock-paper-scissors.roster.prompt")}
          </span>
          <span className="flex items-center gap-2">
            <button
              type="button"
              disabled
              aria-label={t("rock-paper-scissors.roster.previous")}
              className={control}
              style={controlLook(false)}
            >
              {"◀"}
            </button>
            <span className={`${lettering} px-2 text-base`}>
              {t("rock-paper-scissors.roster.page", { page: 1, pages: 1 })}
            </span>
            <button
              type="button"
              disabled
              aria-label={t("rock-paper-scissors.roster.next")}
              className={control}
              style={controlLook(false)}
            >
              {"▶"}
            </button>
          </span>
          <span className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAscending((a) => !a)}
              className={control}
              style={controlLook(false)}
              data-testid="rock-paper-scissors.roster.sort"
            >
              {t(
                ascending
                  ? "rock-paper-scissors.roster.sort.up"
                  : "rock-paper-scissors.roster.sort.down"
              )}
            </button>
            <button
              type="button"
              onClick={() => setFilter((f) => (f === "all" ? "open" : "all"))}
              className={control}
              style={controlLook(false)}
              data-testid="rock-paper-scissors.roster.filter"
            >
              {t(`rock-paper-scissors.roster.filter.${filter}`)}
            </button>
          </span>
        </StoneBar>
        <button
          type="button"
          disabled={!playable(chosen)}
          style={tierGlow(glowTier)}
          data-tier={glowTier}
          onClick={() => onEnter(chosen.id as Tier)}
          className="@container relative isolate flex aspect-[840/297] h-24 shrink-0 items-center justify-center self-center drop-shadow-[0_8px_14px_var(--game-ink)] transition-[translate,filter] enabled:hover:-translate-y-0.5 enabled:hover:brightness-110 enabled:active:translate-y-0.5 disabled:cursor-not-allowed disabled:brightness-[0.6] sm:h-26 xl:h-28"
          data-sound="heavy"
          data-testid="rock-paper-scissors.roster.enter"
        >
          <PlaceBetFace art={art} tier={glowTier} />
          <span className="text-center font-display text-[length:5.6cqw] leading-none whitespace-nowrap font-bold tracking-wide text-(color:--game-gold-light) uppercase [text-shadow:1px_1px_0_var(--game-gold-deep),-1px_1px_0_var(--game-gold-deep),1px_-1px_0_var(--game-gold-deep),-1px_-1px_0_var(--game-gold-deep),0_3px_4px_var(--game-ink),0_0_14px_var(--game-molten-deep)]">
            {t("rock-paper-scissors.roster.enter")}
          </span>
        </button>
      </div>
    </div>
  );
}
