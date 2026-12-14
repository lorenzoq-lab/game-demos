// The game's fixed tables and what each plays, from the prototype's queues,
// lobbies and vs AI mode (at 1 cent = 1 chip):
//  - quick match: one big table with a queue per stake; two players queued at
//    the same stake are paired into a match;
//  - lobbies: eight seats; seated players challenge each other to a match at
//    a stake and hearts of their choosing;
//  - against the AI: one seat; the player picks the wager each match.
// They stand in Roster Select's five tiers: the village (Forest & Shadows,
// the default look), the sea (Deep Waters, one table of each kind in the
// deep-waters skin, with "water" in its id), the cursed hamlet (Nightmares &
// Hexes, the same in the nightmares-hexes skin, with "hex") and the jungle
// (Visayan Terrors, in the visayan-terrors skin, with "visayan"), and the
// gods' court (Visayan Pantheon, visayan-pantheon, with "pantheon"). A tier
// keeps the rules and changes the look and the stakes: each tier's tables take
// bets only within the range Roster Select promises for it (TIER_STAKES).
// meta.ts lists these ids; the engine reads each table's kind from its id.

export const GAME_ID = "rock-paper-scissors";

export const QUICK_SEATS = 16;
export const QUICK_TABLES = 1;

/** How long a challenge stands before it lapses and its stake comes back. */
export const CHALLENGE_TTL_MS = 30_000;
export const LOBBY_SEATS = 8;
export const LOBBY_TABLES = 3;

export const AI_TABLES = 2;

export type TableKind = "quick" | "lobby" | "ai";

export const SEATS_BY_KIND: Readonly<Record<TableKind, number>> = {
  quick: QUICK_SEATS,
  lobby: LOBBY_SEATS,
  ai: 1,
};

export interface TableDef {
  id: string;
  skin?: string;
}

const tables = (prefix: string, n: number): TableDef[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `${GAME_ID}-${prefix}-${i + 1}`,
  }));

/** Roster Select's tiers that have tables, the village first. */
export const TIERS = ["forest", "water", "hex", "visayan", "pantheon"] as const;
export type Tier = (typeof TIERS)[number];

/** The skin each tier's tables show, past the village (the default). */
const TIER_SKINS = {
  water: "deep-waters",
  hex: "nightmares-hexes",
  visayan: "visayan-terrors",
  pantheon: "visayan-pantheon",
} as const;

/** A tier's tables past the village: one of each kind, in its skin. */
const tierTables = (tier: keyof typeof TIER_SKINS): TableDef[] =>
  (["quick", "lobby", "ai"] as const).map((kind) => ({
    id: `${GAME_ID}-${kind}-${tier}-1`,
    skin: TIER_SKINS[tier],
  }));

/**
 * Every table: the village's, quick match first (the game's page joins the
 * first free one), then each other tier's.
 */
export const TABLES: readonly TableDef[] = [
  ...tables("quick", QUICK_TABLES),
  ...tables("lobby", LOBBY_TABLES),
  ...tables("ai", AI_TABLES),
  ...tierTables("water"),
  ...tierTables("hex"),
  ...tierTables("visayan"),
  ...tierTables("pantheon"),
];

/** The tier a table stands in, from its id. */
export const tierOf = (tableId: string): Tier =>
  TIERS.find((tier) => tableId.includes(`-${tier}-`)) ?? "forest";

/** Whether a roster tier has tables. */
export const isTier = (id: string): id is Tier =>
  (TIERS as readonly string[]).includes(id);

/** The first table of `tier` playing `kind`: where Roster Select sends a player. */
export function tableFor(tier: Tier, kind: TableKind): string {
  return TABLES.find(({ id }) => tierOf(id) === tier && kindOf(id) === kind)!
    .id;
}

/** What a table plays, from its id. */
export function kindOf(tableId: string): TableKind {
  const rest = tableId.startsWith(`${GAME_ID}-`)
    ? tableId.slice(GAME_ID.length + 1)
    : "";
  const kind = rest.split("-")[0];
  if (kind === "quick" || kind === "lobby" || kind === "ai") return kind;
  throw new RangeError(`${tableId} is not a rock-paper-scissors table`);
}

/**
 * A tier's stakes, in chips: every bet or stake at its tables (a wager
 * against the AI, a challenge's stake, a quick-match queue) is within them.
 */
export interface Stakes {
  /** The least. */
  min: number;
  /** The most, or null for no limit but the player's chips. */
  max: number | null;
  /** Wagers and challenges go up in steps of this, from `min`. */
  step: number;
  /** The quick match's queues. */
  queue: readonly number[];
}

/**
 * Each tier's stakes, as Roster Select labels them: the village under 500,
 * the sea 500 to 1,500, the hamlet 1,500 to 3,000, the jungle 3,000 to 6,000
 * and the gods' court 6,000 and up, with no limit.
 */
export const TIER_STAKES: Readonly<Record<Tier, Stakes>> = {
  forest: { min: 100, max: 400, step: 100, queue: [100, 200, 400] },
  water: { min: 500, max: 1_500, step: 100, queue: [500, 1_000, 1_500] },
  hex: { min: 1_500, max: 3_000, step: 100, queue: [1_500, 2_000, 3_000] },
  visayan: { min: 3_000, max: 6_000, step: 500, queue: [3_000, 4_500, 6_000] },
  pantheon: { min: 6_000, max: null, step: 500, queue: [6_000, 8_000, 10_000] },
};

/** A table's stakes: its tier's. */
export const stakesOf = (tableId: string): Stakes =>
  TIER_STAKES[tierOf(tableId)];

/** Whether a wager or challenge stake is within a table's stakes. */
export function isStake(tableId: string, amount: number): boolean {
  const { min, max, step } = stakesOf(tableId);
  return (
    Number.isInteger(amount) &&
    amount >= min &&
    (max === null || amount <= max) &&
    (amount - min) % step === 0
  );
}

/** What a refused stake is told: the table's range. */
export function stakesRule(tableId: string): string {
  const { min, max, step } = stakesOf(tableId);
  return max === null
    ? `stakes here are ${min} chips or more, in steps of ${step}`
    : `stakes here are ${min} to ${max} chips, in steps of ${step}`;
}

/** Whether a quick-match table has a queue at that stake. */
export const isQueueStake = (tableId: string, amount: number): boolean =>
  stakesOf(tableId).queue.includes(amount);

// ── Guest profiles ───────────────────────────────────────────────────────

/** A player's name at the table: the prototype's username rules. */
export const NAME_MIN = 3;
export const NAME_MAX = 20;
export const NAME_PATTERN = /^[a-zA-Z0-9_]+$/;

export const isName = (name: unknown): name is string =>
  typeof name === "string" &&
  name.length >= NAME_MIN &&
  name.length <= NAME_MAX &&
  NAME_PATTERN.test(name);
