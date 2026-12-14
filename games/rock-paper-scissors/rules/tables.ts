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
// changes only the look: its tables play the same rules and stakes.
// meta.ts lists these ids; the engine reads each table's kind from its id.

export const GAME_ID = "rock-paper-scissors";

/** The quick-match stakes, in chips (the prototype's $5, $10 and $15 queues). */
export const QUEUE_STAKES = [500, 1_000, 1_500] as const;
export const QUICK_SEATS = 16;
export const QUICK_TABLES = 1;

/** Lobby challenges: 100 to 5,000 chips (the prototype's $1 to $50). */
export const CHALLENGE_MIN = 100;
export const CHALLENGE_MAX = 5_000;
export const CHALLENGE_STEP = 100;
/** How long a challenge stands before it lapses and its stake comes back. */
export const CHALLENGE_TTL_MS = 30_000;
export const LOBBY_SEATS = 8;
export const LOBBY_TABLES = 3;

/** Against the AI: 100 to 1,000 chips (the prototype's $1 to $10). */
export const AI_WAGER_MIN = 100;
export const AI_WAGER_MAX = 1_000;
export const AI_WAGER_STEP = 100;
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

const inSteps = (amount: number, min: number, max: number, step: number) =>
  Number.isInteger(amount) &&
  amount >= min &&
  amount <= max &&
  amount % step === 0;

export const isAiWager = (amount: number): boolean =>
  inSteps(amount, AI_WAGER_MIN, AI_WAGER_MAX, AI_WAGER_STEP);

export const isChallengeStake = (amount: number): boolean =>
  inSteps(amount, CHALLENGE_MIN, CHALLENGE_MAX, CHALLENGE_STEP);

export const isQueueStake = (amount: number): boolean =>
  (QUEUE_STAKES as readonly number[]).includes(amount);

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
