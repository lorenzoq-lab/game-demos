// Presentation-only streams fed by the controller's events (slots-demo's
// symbol-burst and win-highlight events): which cells burst after a spin is
// paid, and a count that moves each time a win is credited. They never
// evaluate a result again, nor change chips or timing.
import type { Cell, Outcome } from "../rules/slots";
import type { SymbolId } from "../rules/symbols";
import type { GameEvent } from "./controller";

export type SymbolBurstCell = Cell & { symbol: SymbolId };
export type SymbolBurstEvent = {
  spinId: number;
  cells: readonly SymbolBurstCell[];
};

/** The cells a paid spin awarded, and the Scatters or Bonus that triggered. */
export function winningBurstCells(
  reels: readonly (readonly SymbolId[])[],
  outcome: Outcome
): SymbolBurstCell[] {
  const cells = new Map<string, SymbolBurstCell>();
  const add = ({ reel, row }: Cell) => {
    const symbol = reels[reel]?.[row];
    if (symbol) cells.set(`${reel}:${row}`, { reel, row, symbol });
  };
  for (const win of outcome.wins) if (win.amount > 0) win.cells.forEach(add);
  reels.forEach((column, reel) =>
    column.forEach((symbol, row) => {
      if (
        (symbol === "scatter" && outcome.freeSpinsActivated) ||
        (symbol === "bonus" && outcome.bonusActivated)
      )
        add({ reel, row });
    })
  );
  return [...cells.values()];
}

type Store<T> = {
  getSnapshot: () => T;
  subscribe: (listener: () => void) => () => void;
};

/** The latest paid spin's burst cells; paid and Free Spins share spin ids. */
export function createSymbolBurstEvents(): Store<SymbolBurstEvent> & {
  handleEvent: (
    event: GameEvent,
    reels: readonly (readonly SymbolId[])[]
  ) => void;
} {
  let snapshot: SymbolBurstEvent = { spinId: 0, cells: [] };
  let lastSettled = 0;
  let activeBonus: number | null = null;
  const listeners = new Set<() => void>();
  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    handleEvent(event, reels) {
      if (event.type === "round-settled") {
        if (event.spinId <= lastSettled || event.spinId < snapshot.spinId)
          return;
        lastSettled = event.spinId;
        snapshot = {
          spinId: event.spinId,
          cells: winningBurstCells(reels, event.outcome),
        };
      } else if (
        event.type === "spin-started" ||
        event.type === "spin-cancelled"
      ) {
        if (event.spinId < snapshot.spinId) return;
        snapshot = { spinId: event.spinId, cells: [] };
      } else if (event.type === "bonus-phase") {
        if (event.phase === "started") {
          activeBonus = event.entryId;
          return;
        }
        if (event.phase !== "ended" || activeBonus !== event.entryId) return;
        activeBonus = null;
        // Continue ends the result on show, even one from an older spin; the
        // reels and the payment stay as they are.
        if (!snapshot.cells.length) return;
        snapshot = { ...snapshot, cells: [] };
      } else return;
      listeners.forEach((listener) => listener());
    },
  };
}

/** A number that moves each time a win or a Sprint Finish flag is credited. */
export function createWinHighlightEvents(): Store<number> & {
  handleEvent: (event: GameEvent) => void;
} {
  let sequence = 0;
  let lastSpin = 0;
  let lastBonus = 0;
  const picks = new Set<number>();
  const listeners = new Set<() => void>();
  return {
    getSnapshot: () => sequence,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    handleEvent(event) {
      if (event.type === "round-settled") {
        if (event.spinId <= lastSpin) return;
        lastSpin = event.spinId;
        if (event.outcome.totalWin <= 0) return;
      } else if (event.type === "bonus-picked") {
        if (event.entryId < lastBonus) return;
        if (event.entryId > lastBonus) {
          lastBonus = event.entryId;
          picks.clear();
        }
        if (picks.has(event.index)) return;
        picks.add(event.index);
      } else return;
      sequence += 1;
      listeners.forEach((listener) => listener());
    },
  };
}
