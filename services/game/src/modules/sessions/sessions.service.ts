// Guest sessions: a name, a bearer token and a play-chip balance. Nothing is
// persisted and nothing expires (a prototype); chips can never be bought.
import { randomBytes, randomUUID } from "node:crypto";
import type { MeResponse, SessionResponse } from "@casino/sdk";
import { BadRequestError, UnauthorizedError } from "../../shared/errors";
import type { Ledger } from "../ledger/ledger";

export const STARTING_CHIPS = 10_000;

export interface Player {
  id: string;
  name: string;
}

/** Letters, digits, spaces and a few separators: names reach other players. */
export function cleanName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const name = raw
    .replace(/[^\p{L}\p{N} _.-]/gu, "")
    .trim()
    .slice(0, 16);
  return name.length >= 2 ? name : null;
}

export class SessionService {
  private readonly byToken = new Map<string, Player>();
  private readonly byId = new Map<string, Player>();
  private readonly lastSeen = new Map<string, number>();

  constructor(
    private readonly ledger: Ledger,
    private readonly clock: () => number
  ) {}

  async start(name: unknown): Promise<SessionResponse> {
    const id = randomUUID();
    const player: Player = {
      id,
      name: cleanName(name) ?? `Guest-${id.slice(0, 4)}`,
    };
    const token = randomBytes(24).toString("base64url");
    this.byToken.set(token, player);
    this.byId.set(id, player);
    this.lastSeen.set(id, this.clock());
    await this.ledger.open(id, STARTING_CHIPS);
    return { playerId: id, name: player.name, token, balance: STARTING_CHIPS };
  }

  /** The player an Authorization header belongs to, or null; marks them seen. */
  playerFor(authorization: string | undefined): Player | null {
    if (!authorization?.startsWith("Bearer ")) return null;
    const player = this.byToken.get(authorization.slice(7)) ?? null;
    if (player) this.lastSeen.set(player.id, this.clock());
    return player;
  }

  requirePlayer(authorization: string | undefined): Player {
    const player = this.playerFor(authorization);
    if (!player) throw new UnauthorizedError();
    return player;
  }

  async me(player: Player): Promise<MeResponse> {
    return {
      playerId: player.id,
      name: player.name,
      balance: await this.ledger.balance(player.id),
    };
  }

  async rename(player: Player, raw: unknown): Promise<MeResponse> {
    const name = cleanName(raw);
    if (!name)
      throw new BadRequestError("a name needs at least 2 letters or digits");
    player.name = name;
    return this.me(player);
  }

  nameOf(playerId: string): string {
    return this.byId.get(playerId)?.name ?? "Player";
  }

  /** When the player last made a request (ms), or 0 if never. */
  lastSeenAt(playerId: string): number {
    return this.lastSeen.get(playerId) ?? 0;
  }
}
