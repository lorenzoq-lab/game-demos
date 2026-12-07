// Hands out items in random order: every item once per round, then
// reshuffles. Ported from roulette-demo's lib/shuffleBag.ts.
/**
 * Hands out items in random order: every item once per round, then reshuffles.
 * The first item of a round is never the one that ended the previous round.
 */
export class ShuffleBag<T> {
  private readonly items: readonly T[];
  private readonly random: () => number;
  private queue: T[] = [];
  private last: T | undefined;

  constructor(items: readonly T[], random = Math.random) {
    this.items = items;
    this.random = random;
  }

  next(): T {
    if (this.queue.length === 0) {
      this.queue = [...this.items];
      for (let i = this.queue.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [this.queue[i], this.queue[j]] = [this.queue[j]!, this.queue[i]!];
      }
      const end = this.queue.length - 1;
      if (end > 0 && this.queue[0] === this.last) {
        [this.queue[0], this.queue[end]] = [this.queue[end]!, this.queue[0]!];
      }
    }
    this.last = this.queue.shift()!;
    return this.last;
  }
}
