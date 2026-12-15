"use client";
// A small notice, over every page, that a host running several instances of
// the app (Vercel, which sets VERCEL) may drop a game: each instance keeps its
// own memory, so one that never saw the player's session can answer them
// (docs/ARCHITECTURE.md, section 10, "Web"). The root layout shows it only
// there, on the browser's first visit, for SHOWN_MS (host-notice.ts), and the
// player can close it sooner.
import { useEffect, useState, useSyncExternalStore } from "react";
import { en_US } from "@/i18n/en_US";
import { translator } from "@/i18n/t";
import { firstVisit, SHOWN_MS } from "./host-notice";

const t = translator(en_US);

/** This page load's answer: decided once, the first time the browser asks. */
let firstHere: boolean | null = null;
const shownHere = () => (firstHere ??= firstVisit(localStorage));
const noChanges = () => () => {};

export function HostNotice() {
  // Never on the server's page, so it and the browser's first render agree.
  const first = useSyncExternalStore(noChanges, shownHere, () => false);
  const [closed, setClosed] = useState(false);
  const open = first && !closed;
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => setClosed(true), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [open]);
  if (!open) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-2 z-50 flex justify-center px-4">
      <p
        role="note"
        data-testid="site.host-notice"
        className="pointer-events-auto flex max-w-md items-start gap-2 rounded-md border border-border bg-surface px-3 py-2 text-xs text-text-muted shadow"
      >
        <span>{t("site.hostNotice.vercel")}</span>
        <button
          type="button"
          onClick={() => setClosed(true)}
          aria-label={t("site.hostNotice.close")}
          className="shrink-0 leading-none text-text hover:text-accent"
          data-testid="site.host-notice.close"
        >
          ×
        </button>
      </p>
    </div>
  );
}
