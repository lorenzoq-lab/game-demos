"use client";
// Bato Bato Pick's settings: a liquid glass plate at the top right, beside
// Leave seat, that opens a pane of the same glass with the player's choices.
// Two for now: whether the village behind the table drifts with the cursor,
// and whether the game plays its sounds (sound.ts). Each choice is this
// browser's (local storage); without storage it holds for the page. Until a
// player chooses, the background moves, unless their system asks for reduced
// motion, and the sound is on.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { gold, paleGold } from "./art";
import { Bevel, c, glass, Glass, glassPlate, mix, Rule } from "./look";
import type { T } from "./shapes";

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/**
 * A player's on/off choice kept under `key`, with `fallback` until they make
 * one: a hook giving it and a setter that remembers it. On the server (and so
 * in the first render) it is off.
 */
function storedSwitch(key: string, fallback: () => boolean) {
  /** The choice made on this page, when storage can't keep it. */
  let chosen: boolean | null = null;
  const read = (): boolean => {
    if (chosen !== null) return chosen;
    try {
      const stored = window.localStorage.getItem(key);
      if (stored !== null) return stored === "on";
    } catch {
      // Storage off: the default.
    }
    return fallback();
  };
  return function useStoredSwitch(): [boolean, (on: boolean) => void] {
    const on = useSyncExternalStore(subscribe, read, () => false);
    const set = (next: boolean) => {
      chosen = next;
      try {
        window.localStorage.setItem(key, next ? "on" : "off");
      } catch {
        // Storage off: kept for this page only.
      }
      listeners.forEach((l) => l());
    };
    return [on, set];
  };
}

/** Whether the background moves with the cursor, and a setter that remembers it. */
export const useMovingBackground = storedSwitch(
  "rock-paper-scissors.movingBackground",
  () =>
    !(
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
);

/** Whether the game plays its sounds, and a setter that remembers it. */
export const useSound = storedSwitch("rock-paper-scissors.sound", () => true);

/** A gear, for the settings plate. */
function Gear() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-4 shrink-0 text-(color:--game-gold-light)"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
      <circle cx="12" cy="12" r="6.6" />
    </svg>
  );
}

/** An on/off switch: a glass track, gold when on, with a steel knob. */
function Switch({
  on,
  onChange,
  label,
  testId,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  label: string;
  testId: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className="relative h-7 w-12 shrink-0 rounded-full transition-[background,box-shadow] duration-200"
      style={{
        background: on
          ? `linear-gradient(180deg, ${c("gold-light")}, ${c("gold")} 55%, ${c("gold-low")})`
          : `linear-gradient(180deg, ${mix("ink", 70)}, ${mix("glass-hi", 80)})`,
        boxShadow: `0 0 0 1px ${c("ink")}, inset 0 1px 2px ${mix("ink", 60)}, inset 0 0 0 1px ${mix("steel", on ? 0 : 35)}`,
      }}
      data-testid={testId}
    >
      <span
        aria-hidden="true"
        className={`absolute top-1 left-1 size-5 rounded-full transition-transform duration-200 ${
          on ? "translate-x-5" : ""
        }`}
        style={{
          background: `radial-gradient(circle at 40% 30%, ${c("steel-light")}, ${c("steel")} 55%, ${c("steel-low")})`,
          boxShadow: `0 1px 3px ${c("ink")}`,
        }}
      />
    </button>
  );
}

/**
 * The settings plate and, open, its pane below it. A click outside or Escape
 * closes it.
 */
export function Settings({
  moving,
  onMoving,
  sound,
  onSound,
  t,
}: {
  moving: boolean;
  onMoving: (on: boolean) => void;
  sound: boolean;
  onSound: (on: boolean) => void;
  t: T;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="rock-paper-scissors-settings"
        onClick={() => setOpen(!open)}
        className={glassPlate}
        style={glass(open, 74)}
        data-testid="rock-paper-scissors.settings"
      >
        <Bevel lit={open} />
        <Gear />
        <span className="sr-only sm:not-sr-only">
          {t("rock-paper-scissors.settings")}
        </span>
      </button>
      {open ? (
        <Glass
          as="section"
          ornate
          id="rock-paper-scissors-settings"
          aria-label={t("rock-paper-scissors.settings")}
          className="absolute top-full right-0 z-30 mt-2 flex w-72 max-w-[calc(100vw-1.5rem)] flex-col gap-3 px-5 pt-4 pb-5"
          data-testid="rock-paper-scissors.settings.pane"
        >
          <h2 className={`${gold} text-center text-lg tracking-wide uppercase`}>
            {t("rock-paper-scissors.settings")}
          </h2>
          <Rule />
          {(
            [
              ["motion", moving, onMoving],
              ["sound", sound, onSound],
            ] as const
          ).map(([name, on, onChange]) => (
            <div key={name} className="flex items-center justify-between gap-4">
              <div className="flex flex-col gap-0.5 text-left">
                <span className={`${paleGold} text-sm`}>
                  {t(`rock-paper-scissors.settings.${name}`)}
                </span>
                <span className="text-xs text-text-muted normal-case">
                  {t(`rock-paper-scissors.settings.${name}Note`)}
                </span>
              </div>
              <Switch
                on={on}
                onChange={onChange}
                label={t(`rock-paper-scissors.settings.${name}`)}
                testId={`rock-paper-scissors.settings.${name}`}
              />
            </div>
          ))}
        </Glass>
      ) : null}
    </div>
  );
}
