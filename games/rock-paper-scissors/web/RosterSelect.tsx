"use client";
// Bato Bato Pick's Roster Select: the first thing a visitor sees, before the
// seat page. Four tables of the mythological creatures (Mga Nilalang), each a
// stake tier with its own trio playing bato, papel and gunting, after the
// designer's roster mockup. Forest & Shadows (Baryo Night) is the table the
// game plays today, with its Tikbalang, Manananggal and Aswang; the other
// three are shown as coming soon, their creatures' art still to come (each
// shows its initial until then). Their stake ranges are labels only for now:
// the rules don't use them yet. Locking a table in opens its seat page.
import { useState } from "react";
import type { ArtName } from "../assets/files";
import { beats, type Card } from "../rules/cards";
import {
  amount,
  Art,
  FIGHTER,
  gold,
  lettering,
  paleGold,
  type ArtUrl,
} from "./art";
import { c, Glass, mix, PlaceBetFace, Ribbon, StoneBar } from "./look";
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
  id: "forest" | "water" | "hex" | "visayan";
  /** Its stake range in chips: under `max` when `min` is 0. */
  min: number;
  max: number;
  /** Open to play; the others are coming soon. */
  open: boolean;
  /** Who plays each hand. */
  trio: Readonly<Record<Card, Creature>>;
}

const creature = (name: string): Creature => ({
  name: `rock-paper-scissors.roster.creature.${name}`,
  portrait: null,
});

/** The four tables, in ascending stakes (the mockup's top row). */
export const ROSTER: readonly RosterTable[] = [
  {
    id: "forest",
    min: 0,
    max: 500,
    open: true,
    trio: {
      rock: {
        name: "rock-paper-scissors.card.rock",
        portrait: FIGHTER.rock.portrait,
      },
      paper: {
        name: "rock-paper-scissors.card.paper",
        portrait: FIGHTER.paper.portrait,
      },
      scissors: {
        name: "rock-paper-scissors.card.scissors",
        portrait: FIGHTER.scissors.portrait,
      },
    },
  },
  {
    id: "water",
    min: 500,
    max: 1_500,
    open: false,
    trio: {
      rock: creature("bakunawa"),
      paper: creature("sirena"),
      scissors: creature("siyokoy"),
    },
  },
  {
    id: "hex",
    min: 1_500,
    max: 3_000,
    open: false,
    trio: {
      rock: creature("sarangay"),
      paper: creature("batibat"),
      scissors: creature("sigbin"),
    },
  },
  {
    id: "visayan",
    min: 3_000,
    max: 6_000,
    open: false,
    trio: {
      rock: creature("bungisngis"),
      paper: creature("mangkukulam"),
      scissors: creature("wakwak"),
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
            style={{ objectPosition: "45% 30%" }}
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
  selected,
  onSelect,
  art,
  t,
}: {
  table: RosterTable;
  selected: boolean;
  onSelect: () => void;
  art: ArtUrl;
  t: T;
}) {
  const place = t(`rock-paper-scissors.roster.place.${table.id}`);
  const stakes =
    table.min === 0
      ? t("rock-paper-scissors.roster.stakes.under", {
          place,
          max: amount(table.max),
        })
      : t("rock-paper-scissors.roster.stakes.range", {
          place,
          min: amount(table.min),
          max: amount(table.max),
        });
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={!table.open}
      onClick={onSelect}
      className="group relative flex flex-col items-stretch gap-3 rounded-[0.9rem] px-3 pt-2 pb-3 text-left transition-[translate,filter] enabled:hover:-translate-y-0.5 enabled:hover:brightness-110 disabled:cursor-not-allowed"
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
        <span className="font-body text-[0.7rem] leading-tight text-text [text-shadow:0_1px_1px_var(--game-ink)] sm:text-xs">
          {stakes}
        </span>
      </Ribbon>
      <span
        className={`relative grid grid-cols-3 gap-1.5 ${table.open ? "" : "brightness-[0.55] grayscale-[0.5]"}`}
      >
        {TRIO_ORDER.map((card) => (
          <CreatureCard key={card} table={table} card={card} art={art} t={t} />
        ))}
      </span>
      {table.open ? null : (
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

export function RosterSelect({
  onEnter,
  art,
  t,
}: {
  /** The table locked in: only an open one. */
  onEnter: (table: RosterTable) => void;
  art: ArtUrl;
  t: T;
}) {
  const [selected, setSelected] = useState<RosterTable["id"]>("forest");
  const [ascending, setAscending] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");
  const shown = ROSTER.filter((x) => filter === "all" || x.open).sort((a, b) =>
    ascending ? a.min - b.min : b.min - a.min
  );
  const chosen = ROSTER.find((x) => x.id === selected)!;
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {shown.map((table) => (
            <TableCard
              key={table.id}
              table={table}
              selected={table.id === selected}
              onSelect={() => setSelected(table.id)}
              art={art}
              t={t}
            />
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
          disabled={!chosen.open}
          onClick={() => onEnter(chosen)}
          className="@container relative isolate flex aspect-[840/297] h-24 shrink-0 items-center justify-center self-center drop-shadow-[0_8px_14px_var(--game-ink)] transition-[translate,filter] enabled:hover:-translate-y-0.5 enabled:hover:brightness-110 enabled:active:translate-y-0.5 disabled:cursor-not-allowed disabled:brightness-[0.6] sm:h-26 xl:h-28"
          data-sound="heavy"
          data-testid="rock-paper-scissors.roster.enter"
        >
          <PlaceBetFace art={art} />
          <span className="text-center font-display text-[length:5.6cqw] leading-none whitespace-nowrap font-bold tracking-wide text-(color:--game-gold-light) uppercase [text-shadow:1px_1px_0_var(--game-gold-deep),-1px_1px_0_var(--game-gold-deep),1px_-1px_0_var(--game-gold-deep),-1px_-1px_0_var(--game-gold-deep),0_3px_4px_var(--game-ink),0_0_14px_var(--game-molten-deep)]">
            {t("rock-paper-scissors.roster.enter")}
          </span>
        </button>
      </div>
    </div>
  );
}
