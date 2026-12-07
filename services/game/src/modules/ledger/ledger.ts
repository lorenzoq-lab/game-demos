// The chip ledger, append-only: a balance is always the sum of its entries.
// Async, so the in-memory one can become a database without touching callers.
// Taken from VCW's services/game/src/ledger.ts.
import { InsufficientChipsError } from "../../shared/errors";

export interface LedgerEntry {
  seq: number;
  playerId: string;
  /** Positive for credits, negative for debits; always whole chips. */
  delta: number;
  reason: string;
  /** What the entry relates to, such as "dice-1#12" (round 12 at table dice-1). */
  ref: string;
  at: string;
}

export interface Ledger {
  open(playerId: string, initialBalance: number): Promise<void>;
  balance(playerId: string): Promise<number>;
  /** Rejects with InsufficientChipsError rather than going negative. */
  debit(
    playerId: string,
    amount: number,
    reason: string,
    ref: string
  ): Promise<void>;
  credit(
    playerId: string,
    amount: number,
    reason: string,
    ref: string
  ): Promise<void>;
  entries(playerId?: string): Promise<LedgerEntry[]>;
}

function assertAmount(amount: number): void {
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new RangeError(
      `ledger amounts are positive whole numbers, not ${amount}`
    );
  }
}

/** Keeps everything in memory: every balance is lost on restart. */
export class InMemoryLedger implements Ledger {
  private readonly log: LedgerEntry[] = [];
  private readonly balances = new Map<string, number>();

  async open(playerId: string, initialBalance: number): Promise<void> {
    if (this.balances.has(playerId))
      throw new RangeError("account already exists");
    this.balances.set(playerId, 0);
    if (initialBalance > 0)
      this.append(playerId, initialBalance, "grant", "signup");
  }

  async balance(playerId: string): Promise<number> {
    return this.require(playerId);
  }

  async debit(
    playerId: string,
    amount: number,
    reason: string,
    ref: string
  ): Promise<void> {
    assertAmount(amount);
    if (this.require(playerId) < amount) throw new InsufficientChipsError();
    this.append(playerId, -amount, reason, ref);
  }

  async credit(
    playerId: string,
    amount: number,
    reason: string,
    ref: string
  ): Promise<void> {
    assertAmount(amount);
    this.require(playerId);
    this.append(playerId, amount, reason, ref);
  }

  async entries(playerId?: string): Promise<LedgerEntry[]> {
    return playerId === undefined
      ? this.log.slice()
      : this.log.filter((e) => e.playerId === playerId);
  }

  private require(playerId: string): number {
    const balance = this.balances.get(playerId);
    if (balance === undefined) throw new RangeError("no such account");
    return balance;
  }

  private append(
    playerId: string,
    delta: number,
    reason: string,
    ref: string
  ): void {
    this.log.push({
      seq: this.log.length + 1,
      playerId,
      delta,
      reason,
      ref,
      at: new Date().toISOString(),
    });
    this.balances.set(playerId, (this.balances.get(playerId) ?? 0) + delta);
  }
}
