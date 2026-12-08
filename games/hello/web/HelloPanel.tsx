"use client";
// hello's panel: seats, the die, and the bet controls. Gets everything from its
// host (PanelProps) and styles itself with tokens only, so skins restyle it.
import { useEffect, useState } from "react";
import type { PanelProps } from "@game-demos/shared/panel";
import { FELT } from "../assets/keys";
import type { Spot } from "../rules/engine";
import type { HelloView } from "../rules/view";

const AMOUNTS = [10, 50, 100, 500] as const;

/** Re-renders every quarter second while a countdown is showing. */
function useNow(serverNow: () => number, running: boolean): number {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(serverNow()), 250);
    return () => clearInterval(timer);
  }, [running, serverNow]);
  return running ? now : serverNow();
}

export function HelloPanel({
  view,
  names,
  playerId,
  act,
  error,
  serverNow,
  t,
  assets,
}: PanelProps<HelloView>) {
  const [amount, setAmount] = useState<number>(AMOUNTS[1]);
  const [busy, setBusy] = useState(false);
  const now = useNow(serverNow, view.closesAt !== null);
  const seated = view.yourSeat !== -1;
  const myBet = playerId ? view.bets[playerId] : undefined;
  const payout = playerId ? view.lastPayouts[playerId] : undefined;
  // The skin's felt, round the die (decoration only, so text stays on tokens).
  const felt = assets.file(FELT);

  const send = async (action: Parameters<typeof act>[0]) => {
    setBusy(true);
    try {
      await act(action);
    } finally {
      setBusy(false);
    }
  };

  let status: string;
  if (view.phase === "result" && view.lastRoll !== null) {
    status = t("hello.phase.result", { roll: view.lastRoll });
  } else if (view.closesAt !== null) {
    const seconds = Math.max(0, Math.ceil((view.closesAt - now) / 1000));
    status = t("hello.phase.betting", { seconds });
  } else {
    status = t("hello.phase.waiting");
  }

  return (
    <section
      className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 font-body text-text"
      data-testid="hello.panel"
    >
      <header className="flex items-baseline justify-between gap-4">
        <h1 className="font-display text-3xl" data-testid="hello.brand">
          {t("hello.brand")}
        </h1>
        <p className="text-text-muted">
          {t("hello.round", { round: view.round })}
        </p>
      </header>

      <div
        className="flex flex-col items-center gap-3 rounded-md border border-border bg-surface p-6"
        data-testid="hello.status"
      >
        <div
          className="rounded-md bg-surface-raised p-4"
          style={felt ? { backgroundImage: `url(${felt})` } : undefined}
          data-testid="hello.felt"
          data-art={felt ? "loaded" : "none"}
        >
          <div
            aria-live="polite"
            className="flex size-24 items-center justify-center rounded-md bg-surface-raised font-display text-5xl"
          >
            {view.phase === "result" ? view.lastRoll : "?"}
          </div>
        </div>
        <p className="text-lg">{status}</p>
        {view.phase === "result" && payout !== undefined ? (
          <p className={payout > 0 ? "text-success" : "text-text-muted"}>
            {payout > 0
              ? t("hello.result.won", { amount: payout })
              : t("hello.result.lost")}
          </p>
        ) : null}
      </div>

      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {view.seats.map((occupant, seat) => {
          const bet = occupant ? view.bets[occupant] : undefined;
          return (
            <li
              key={seat}
              className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-md border border-border bg-surface p-3 text-center"
              data-testid={`hello.seat.${seat}`}
            >
              {occupant === null ? (
                seated ? (
                  <span className="text-text-muted">
                    {t("hello.seat.empty")}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void send({ type: "sit", seat })}
                    className="min-h-11 rounded-sm bg-accent px-4 text-accent-text disabled:opacity-60"
                  >
                    {t("hello.seat.sit")}
                  </button>
                )
              ) : (
                <>
                  <span className="font-display">
                    {occupant === playerId
                      ? t("hello.seat.you")
                      : (names[occupant] ?? "?")}
                  </span>
                  {bet ? (
                    <span className="text-sm text-text-muted">
                      {t("hello.bet.placed", {
                        amount: bet.amount,
                        spot: t(`hello.spot.${bet.spot}`),
                      })}
                    </span>
                  ) : null}
                </>
              )}
            </li>
          );
        })}
      </ol>

      {seated ? (
        <div className="flex flex-col gap-3 rounded-md border border-border bg-surface p-4">
          <fieldset className="flex flex-wrap items-center gap-2">
            <legend className="mb-2 text-text-muted">
              {t("hello.bet.amount")}
            </legend>
            {AMOUNTS.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={amount === value}
                onClick={() => setAmount(value)}
                className={`min-h-11 min-w-11 rounded-sm border px-3 ${
                  amount === value
                    ? "border-accent bg-accent text-accent-text"
                    : "border-border bg-surface-raised"
                }`}
              >
                {value}
              </button>
            ))}
          </fieldset>
          <div className="flex flex-wrap gap-2">
            {(["low", "high"] as const satisfies readonly Spot[]).map(
              (spot) => (
                <button
                  key={spot}
                  type="button"
                  disabled={
                    busy || view.phase !== "betting" || myBet !== undefined
                  }
                  onClick={() => void send({ type: "bet", spot, amount })}
                  className="min-h-11 flex-1 rounded-sm bg-accent px-4 text-accent-text disabled:opacity-60"
                  data-testid={`hello.bet.${spot}`}
                >
                  {t(`hello.bet.${spot}`)}
                </button>
              )
            )}
          </div>
          <button
            type="button"
            disabled={busy || myBet !== undefined}
            onClick={() => void send({ type: "leave" })}
            className="min-h-11 self-start rounded-sm border border-border px-4 disabled:opacity-60"
          >
            {t("hello.leave")}
          </button>
        </div>
      ) : (
        <p className="text-text-muted">{t("hello.sitFirst")}</p>
      )}

      {error ? (
        <p role="alert" className="text-danger" data-testid="hello.error">
          {error}
        </p>
      ) : null}
    </section>
  );
}
