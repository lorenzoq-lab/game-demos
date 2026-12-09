"use client";
// Game Information: How to Play, Symbols and Controls (slots-demo's dialog).
import { useEffect, useRef, useState, type RefObject } from "react";
import { BONUS, RULES } from "../rules/config";
import type { SymbolId } from "../rules/symbols";
import { usePanelClose, tabKey } from "./dialogs";
import { formatChips } from "./format";
import { Art, useGameSession } from "./session";
import { informationArt as art, symbolSlot, type UiSprite } from "./sprites";

const tabs = ["howTo", "symbols", "controls"] as const;

function Artwork({
  sprite,
  className = "",
}: {
  sprite: UiSprite;
  className?: string;
}) {
  return (
    <Art
      slot={sprite.slot}
      width={sprite.width}
      height={sprite.height}
      loading="eager"
      className={`information-art ${className}`}
    />
  );
}

function ButtonArt({ frames }: { frames: typeof art.close }) {
  return (
    <>
      <Artwork sprite={frames.default} className="information-default" />
      <Artwork sprite={frames.hover} className="information-hover" />
      <Artwork sprite={frames.pressed} className="information-pressed" />
    </>
  );
}

function SymbolArt({ id }: { id: SymbolId }) {
  const { t } = useGameSession();
  return (
    <Art
      slot={symbolSlot(id)}
      alt={t(`sprint-royale.symbol.${id}`)}
      width={100}
      height={100}
      loading="eager"
      className="information-symbol"
    />
  );
}

function HowToPlay() {
  const { t } = useGameSession();
  return (
    <>
      <div className="information-steps">
        {[1, 2, 3, 4].map((step) => (
          <article className="information-step" key={step}>
            <Artwork sprite={art.card} />
            <span className="information-number">0{step}</span>
            <div>
              <h3>{t(`sprint-royale.info.step${step}.title`)}</h3>
              <p>
                {t(`sprint-royale.info.step${step}.text`, {
                  min: formatChips(RULES.minimumBet),
                })}
              </p>
            </div>
          </article>
        ))}
      </div>
      <p className="information-note">{t("sprint-royale.info.howToNote")}</p>
    </>
  );
}

function Symbols() {
  const { t } = useGameSession();
  const vars = {
    scatters: RULES.scatterSymbols,
    spins: RULES.freeSpinCount,
    retrigger: RULES.freeSpinRetriggerCount,
    cap: RULES.maxFreeSpinsPerFeature,
    bonuses: RULES.bonusSymbols,
    picks: BONUS.selections,
    flags: BONUS.rewards.length,
  };
  return (
    <>
      <div
        className="information-specials"
        aria-label={t("sprint-royale.info.specials")}
      >
        {(["wild", "scatter", "bonus"] as const).map((id) => (
          <article className="information-card information-special" key={id}>
            <SymbolArt id={id} />
            <div>
              <h3>{t(`sprint-royale.feature.${id}.title`)}</h3>
              <h4>{t(`sprint-royale.feature.${id}.name`)}</h4>
              <p>{t(`sprint-royale.info.${id}`, vars)}</p>
            </div>
          </article>
        ))}
      </div>
      <div className="information-groups">
        {(
          [
            ["premium", ["shoes", "stopwatch", "medal", "trophy"]],
            ["regular", ["bottle", "cap", "energy-drink", "bib"]],
          ] as const
        ).map(([group, ids]) => (
          <section className="information-card" key={group}>
            <h3>{t(`sprint-royale.paytable.${group}`)}</h3>
            <div className="information-group-symbols">
              {ids.map((id) => (
                <figure key={id}>
                  <SymbolArt id={id} />
                  <figcaption>{t(`sprint-royale.symbol.${id}`)}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        ))}
      </div>
      <p className="information-note">{t("sprint-royale.info.symbolsNote")}</p>
    </>
  );
}

type ControlRow = {
  id: string;
  title: string;
  text: string;
  icons?: readonly string[];
  mark?: string;
};

function Controls() {
  const { t, art: fileOf } = useGameSession();
  const controls: readonly ControlRow[] = [
    {
      id: "spin",
      title: t("sprint-royale.control.spin"),
      text: t("sprint-royale.info.control.spin"),
      icons: [art.icons.spin],
    },
    {
      id: "bet",
      title: t("sprint-royale.info.control.bet.title"),
      text: t("sprint-royale.info.control.bet"),
      icons: [art.icons.betMinus, art.icons.betPlus],
    },
    ...(["totalBet", "balance", "win"] as const).map((id) => ({
      id,
      title: t(`sprint-royale.info.control.${id}.title`),
      text: t(`sprint-royale.info.control.${id}`),
      mark: t(`sprint-royale.info.control.${id}.mark`),
    })),
    ...(["autoplay", "turbo", "paytable", "sound"] as const).map((id) => ({
      id,
      title: t(`sprint-royale.control.${id}`),
      text: t(`sprint-royale.info.control.${id}`),
      icons: [art.icons[id]],
    })),
  ];
  return (
    <div className="information-controls">
      {controls.map((control) => (
        <article className="information-card" key={control.id}>
          <span className="information-control-icon" aria-hidden="true">
            {control.icons ? (
              control.icons.map((slot) => {
                const file = fileOf(slot);
                return (
                  <span
                    key={slot}
                    className="information-control-glyph"
                    style={file ? { maskImage: `url("${file}")` } : undefined}
                  />
                );
              })
            ) : (
              <span className="information-control-mark">{control.mark}</span>
            )}
          </span>
          <div>
            <h3>{control.title}</h3>
            <p>{control.text}</p>
          </div>
        </article>
      ))}
    </div>
  );
}

export function GameInformation({
  onClose: finishClose,
  returnFocus,
}: {
  onClose: () => void;
  returnFocus: RefObject<HTMLButtonElement | null>;
}) {
  const { t } = useGameSession();
  const dialog = useRef<HTMLDialogElement>(null);
  const onClose = usePanelClose(dialog, finishClose);
  const tabButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const [tab, setTab] = useState(0);
  useEffect(() => {
    const node = dialog.current;
    const launcher = returnFocus.current;
    // A native modal makes everything behind it inert, the chat included.
    node?.showModal();
    tabButtons.current[0]?.focus();
    return () => {
      node?.close();
      launcher?.focus();
    };
  }, [returnFocus]);
  return (
    <dialog
      ref={dialog}
      className="game-information"
      aria-labelledby="sprint-royale-information-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <Artwork sprite={art.panel} />
      <header className="information-heading">
        <p>{t("sprint-royale.brand.caps")}</p>
        <h2 id="sprint-royale-information-title">
          {t("sprint-royale.info.title")}
        </h2>
      </header>
      <button
        type="button"
        className="information-button information-close"
        aria-label={t("sprint-royale.info.close")}
        onClick={onClose}
      >
        <ButtonArt frames={art.close} />
      </button>
      <div
        className="information-tabs"
        role="tablist"
        aria-label={t("sprint-royale.info.tabs")}
      >
        {tabs.map((id, index) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`sprint-royale-information-tab-${index}`}
            aria-controls={`sprint-royale-information-content-${index}`}
            aria-selected={tab === index}
            tabIndex={tab === index ? 0 : -1}
            ref={(node) => {
              tabButtons.current[index] = node;
            }}
            className={`information-button ${tab === index ? "information-tab-active" : ""}`}
            onClick={() => setTab(index)}
            onKeyDown={(event) => {
              const next = tabKey(event, index, tabs.length);
              if (next === null) return;
              setTab(next);
              tabButtons.current[next]?.focus();
            }}
          >
            <Artwork
              sprite={tab === index ? art.tabs.active : art.tabs.default}
              className="information-tab-face"
            />
            {tab !== index ? (
              <Artwork sprite={art.tabs.hover} className="information-hover" />
            ) : null}
            <span>{t(`sprint-royale.info.tab.${id}`)}</span>
          </button>
        ))}
      </div>
      {tabs.map((id, index) => (
        <div
          key={id}
          role="tabpanel"
          id={`sprint-royale-information-content-${index}`}
          aria-labelledby={`sprint-royale-information-tab-${index}`}
          hidden={index !== tab}
          tabIndex={0}
          className="information-content"
        >
          {index === 0 ? (
            <HowToPlay />
          ) : index === 1 ? (
            <Symbols />
          ) : (
            <Controls />
          )}
        </div>
      ))}
      <footer className="information-footer">
        <p>{t("sprint-royale.paytable.grid")}</p>
        <button
          type="button"
          className="information-button information-back"
          onClick={onClose}
        >
          <ButtonArt frames={art.primary} />
          <span>{t("sprint-royale.paytable.back")}</span>
        </button>
      </footer>
    </dialog>
  );
}
