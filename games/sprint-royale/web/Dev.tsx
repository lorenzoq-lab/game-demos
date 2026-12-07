"use client";
// The development preview (development builds only): shows each visual state
// over the reels without touching the table, and switches the characters'
// animation mode (slots-demo's state selector).
import { useEffect, useRef, useState } from "react";
import {
  setCharacterAnimationMode,
  useCharacterAnimationMode,
} from "./characters/CharacterDisplay";
import { presentations } from "./presentations";
import { useGameSession } from "./session";

const modes = ["sprite-sheet", "css", "static"] as const;

function CharacterAnimationModeSelector() {
  const { t } = useGameSession();
  const mode = useCharacterAnimationMode();
  return (
    <label className="border-(color:--game-white)/25 text-(color:--game-white)/80 ml-2 flex items-center gap-1.5 border-l pl-2 text-[10px]">
      {t("sprint-royale.dev.mode")}
      <select
        value={mode}
        onChange={(event) => {
          const value = modes.find(
            (candidate) => candidate === event.target.value
          );
          if (value) setCharacterAnimationMode(value);
        }}
        className="border-(color:--game-white)/30 bg-(color:--game-navy) text-(color:--game-white) focus-visible:outline-(color:--game-white) rounded border px-1.5 py-1 focus-visible:outline"
      >
        {modes.map((value) => (
          <option key={value} value={value}>
            {t(`sprint-royale.dev.mode.${value}`)}
          </option>
        ))}
      </select>
    </label>
  );
}

const roundButton =
  "border-(color:--game-gold)/70 text-(color:--game-gold) hover:bg-(color:--game-cobalt) active:bg-(color:--game-gold) active:text-(color:--game-navy) focus-visible:outline-(color:--game-white) flex cursor-pointer items-center justify-center rounded-full border focus-visible:outline-2 focus-visible:outline-offset-2";

export function StateSelector() {
  const [open, setOpen] = useState(false);
  const closeButton = useRef<HTMLButtonElement>(null);
  const reopenButton = useRef<HTMLButtonElement>(null);
  const previousOpen = useRef(open);
  const { state, actions, presentation: shown, t } = useGameSession();
  const locked =
    state.status !== "idle" ||
    state.autoplay ||
    state.freeSpins !== null ||
    state.bonus !== null ||
    state.bonusQueue > 0;
  useEffect(() => {
    if (previousOpen.current === open) return;
    previousOpen.current = open;
    (open ? closeButton : reopenButton).current?.focus();
  }, [open]);
  return (
    <>
      <nav
        id="sprint-royale-development-preview"
        aria-label={t("sprint-royale.dev.preview")}
        hidden={!open}
        className={`border-(color:--game-white)/30 bg-(color:--game-navy)/95 absolute top-3 right-3 left-3 z-50 ${open ? "flex" : "hidden"} w-fit max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-1 rounded-lg border p-1.5 pr-10 shadow-lg`}
      >
        <button
          ref={closeButton}
          type="button"
          aria-label={t("sprint-royale.dev.close")}
          title={t("sprint-royale.dev.close")}
          onClick={() => setOpen(false)}
          className={`${roundButton} bg-(color:--game-navy) absolute top-1.5 right-1.5 h-6 w-6`}
        >
          <span aria-hidden="true" className="text-xl leading-none">
            ×
          </span>
        </button>
        <p className="text-(color:--game-white)/50 px-1.5 text-[9px] font-semibold tracking-[0.16em]">
          {t("sprint-royale.dev.label")}
        </p>
        {presentations.map((presentation) => {
          const selected = presentation.id === shown.id;
          return (
            <button
              key={presentation.id}
              type="button"
              onClick={() => actions.preview(presentation.id)}
              disabled={locked}
              title={t(
                locked ? "sprint-royale.dev.locked" : "sprint-royale.dev.hint"
              )}
              aria-current={selected ? "page" : undefined}
              className={`focus-visible:outline-(color:--game-white) rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-[0.08em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${
                selected
                  ? "bg-(color:--game-gold) text-(color:--game-navy)"
                  : "text-(color:--game-white)/80"
              }`}
            >
              {t(`sprint-royale.dev.${presentation.id}`)}
            </button>
          );
        })}
        <CharacterAnimationModeSelector />
      </nav>
      {!open ? (
        <button
          ref={reopenButton}
          type="button"
          aria-label={t("sprint-royale.dev.open")}
          title={t("sprint-royale.dev.open")}
          aria-controls="sprint-royale-development-preview"
          aria-expanded={false}
          onClick={() => setOpen(true)}
          className={`${roundButton} bg-(color:--game-navy)/95 absolute top-3 left-3 z-50 h-10 w-10 text-[9px] font-bold tracking-wide shadow-lg`}
        >
          <span aria-hidden="true">{t("sprint-royale.dev.button")}</span>
        </button>
      ) : null}
    </>
  );
}
