"use client";
// The developer tools (development builds only): the testing tool, which
// plays prearranged results on a practice table with practice chips
// (slots-demo's testing tool). It never touches the real table.
import { useEffect, useRef, useState } from "react";
import {
  demoScenarioGroups,
  demoShowcaseSteps,
  type DemoScenario,
} from "./scripts";
import { useGameSession } from "./session";

const roundButton =
  "border-(color:--game-gold)/70 text-(color:--game-gold) hover:bg-(color:--game-cobalt) active:bg-(color:--game-gold) active:text-(color:--game-navy) focus-visible:outline-(color:--game-white) flex cursor-pointer items-center justify-center rounded-full border focus-visible:outline-2 focus-visible:outline-offset-2";
const button =
  "min-h-9 rounded-md border px-3 py-1.5 text-[11px] leading-tight font-bold tracking-wide enabled:cursor-pointer enabled:active:brightness-90 disabled:opacity-45 motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(color:--game-white)";
const secondary = `${button} border-(color:--game-white)/25 bg-(color:--game-navy) text-(color:--game-white) enabled:hover:bg-(color:--game-cobalt) aria-pressed:border-(color:--game-gold) aria-pressed:bg-(color:--game-cobalt)/45 aria-pressed:text-(color:--game-gold)`;

function TestingToolControls() {
  const { testingTool, state, tutorial, t } = useGameSession();
  const [scenario, setScenario] = useState<DemoScenario>("base");
  const selection = testingTool.selection;
  const showcase = selection?.scenario === "showcase";
  const step = showcase
    ? demoShowcaseSteps[selection.index]
    : selection?.scenario;
  const canReplay =
    testingTool.status === "completed" && selection?.scenario === scenario;
  const detail =
    state.bonus?.phase === "selecting"
      ? "sprint-royale.dev.detail.pick"
      : state.bonus?.phase === "completed"
        ? "sprint-royale.dev.detail.continue"
        : state.freeSpins && state.freeSpins.phase !== "completed"
          ? "sprint-royale.dev.detail.free"
          : tutorial.active
            ? "sprint-royale.dev.detail.tutorial"
            : !testingTool.active && !testingTool.ready
              ? "sprint-royale.dev.detail.wait"
              : null;
  return (
    <section
      aria-labelledby="sprint-royale-testing-title"
      className="grid max-h-[min(75dvh,24rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-2 p-3"
    >
      <header className="pr-10">
        <h2
          id="sprint-royale-testing-title"
          className="text-(color:--game-gold) text-sm font-extrabold tracking-[0.12em]"
        >
          {t("sprint-royale.dev.title")}
        </h2>
        <p className="text-(color:--game-white)/70 mt-0.5 text-xs">
          {t("sprint-royale.dev.intro")}
        </p>
      </header>
      <div className="divide-(color:--game-white)/15 border-(color:--game-white)/20 divide-y overflow-y-auto overscroll-contain border-y px-1">
        {demoScenarioGroups.map((group) => (
          <div
            key={group.id}
            role="group"
            aria-label={t(`sprint-royale.dev.group.${group.id}`)}
            className="grid grid-cols-[6.25rem_minmax(0,1fr)] items-center gap-2 py-1.5 max-[380px]:grid-cols-1"
          >
            <h3 className="text-(color:--game-white)/85 text-[11px] font-bold">
              {t(`sprint-royale.dev.group.${group.id}`)}
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {group.steps.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={secondary}
                  disabled={!testingTool.ready}
                  aria-pressed={scenario === id}
                  onClick={() => setScenario(id)}
                >
                  {t(`sprint-royale.dev.scenario.${id}`)}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <footer className="grid gap-2">
        <p
          role="status"
          data-testing-tool-status={testingTool.status}
          className="text-(color:--game-white)/85 text-xs"
        >
          {showcase
            ? `${t("sprint-royale.dev.step", { step: selection.index + 1, steps: demoShowcaseSteps.length })} · `
            : null}
          {step ? `${t(`sprint-royale.dev.scenario.${step}`)} · ` : null}
          {t(`sprint-royale.dev.status.${testingTool.status}`)}
          {detail ? (
            <span className="text-(color:--game-white)/70 ml-1.5">
              {t(detail)}
            </span>
          ) : null}
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            className={`${button} border-(color:--game-gold) bg-(color:--game-gold) text-(color:--game-navy) enabled:hover:bg-(color:--game-dev-hover)`}
            disabled={!testingTool.ready}
            onClick={
              canReplay ? testingTool.replay : () => testingTool.start(scenario)
            }
          >
            {t(
              canReplay ? "sprint-royale.dev.replay" : "sprint-royale.dev.run"
            )}
          </button>
          {showcase && scenario === "showcase" ? (
            <button
              type="button"
              className={secondary}
              disabled={!testingTool.canNext}
              onClick={testingTool.next}
            >
              {t("sprint-royale.dev.next")}
            </button>
          ) : null}
          <button
            type="button"
            className={secondary}
            disabled={!testingTool.active}
            onClick={testingTool.reset}
          >
            {t("sprint-royale.dev.reset")}
          </button>
          <button
            type="button"
            className={secondary}
            disabled={!testingTool.active}
            onClick={testingTool.exit}
          >
            {t("sprint-royale.dev.exit")}
          </button>
        </div>
      </footer>
    </section>
  );
}

export function DeveloperTools() {
  const [open, setOpen] = useState(false);
  const closeButton = useRef<HTMLButtonElement>(null);
  const reopenButton = useRef<HTMLButtonElement>(null);
  const previousOpen = useRef(open);
  const { testingTool, t } = useGameSession();
  useEffect(() => {
    if (previousOpen.current === open) return;
    previousOpen.current = open;
    (open ? closeButton : reopenButton).current?.focus();
  }, [open]);
  return (
    <>
      <nav
        id="sprint-royale-developer-tools"
        aria-label={t("sprint-royale.dev.tools")}
        hidden={!open}
        className={`border-(color:--game-gold)/45 bg-(color:--game-navy)/95 absolute top-3 left-3 z-[80] ${open ? "block" : "hidden"} w-[38rem] max-w-[calc(100%-1.5rem)] rounded-lg border shadow-lg`}
      >
        <button
          ref={closeButton}
          type="button"
          aria-label={t("sprint-royale.dev.close")}
          title={t("sprint-royale.dev.close")}
          onClick={() => setOpen(false)}
          className={`${roundButton} bg-(color:--game-navy) absolute top-2 right-3 z-10 h-8 w-8`}
        >
          <span aria-hidden="true" className="text-xl leading-none">
            ×
          </span>
        </button>
        <TestingToolControls />
      </nav>
      {!open ? (
        <button
          ref={reopenButton}
          type="button"
          aria-label={t("sprint-royale.dev.open")}
          title={t("sprint-royale.dev.open")}
          aria-controls="sprint-royale-developer-tools"
          aria-expanded={false}
          onClick={() => setOpen(true)}
          className={`${roundButton} bg-(color:--game-navy)/95 absolute top-3 left-3 z-[80] h-10 min-w-10 px-2 text-[9px] font-bold tracking-wide shadow-lg`}
        >
          <span aria-hidden="true">
            {t(
              testingTool.active
                ? "sprint-royale.dev.buttonActive"
                : "sprint-royale.dev.button"
            )}
          </span>
        </button>
      ) : null}
    </>
  );
}
