"use client";
// The Paytable: symbol payouts, the special features and the win rules
// (slots-demo's dialog). Its two background bitmaps reach the stylesheet as
// custom properties holding their sprites' URLs.
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import {
  BONUS,
  PAYLINES,
  PAYOUT_GROUPS,
  PAYTABLE,
  RULES,
} from "../rules/config";
import {
  SYMBOL_KIND,
  type PayingSymbol,
  type SymbolId,
} from "../rules/symbols";
import { tabKey, usePanelClose } from "./dialogs";
import { formatChips, pendingBet } from "./format";
import { Art, useGameSession } from "./session";
import { paytableArt as art } from "./sprites";

const tabs = ["payouts", "features", "rules"] as const;

function ButtonArt({ name }: { name: "close" | "primary" }) {
  const frames = art[name];
  return (
    <>
      {(["default", "hover", "pressed"] as const).map((state) => (
        <Art
          key={state}
          slot={frames[state].slot}
          width={frames[state].width}
          height={frames[state].height}
          loading="eager"
          className={`paytable-button-art paytable-${state}`}
        />
      ))}
    </>
  );
}

function SymbolArt({ id }: { id: SymbolId }) {
  const { t } = useGameSession();
  return (
    <Art
      slot={`symbol-${id}`}
      alt={t(`sprint-royale.symbol.${id}`)}
      width={100}
      height={100}
      loading="eager"
      className="paytable-symbol"
    />
  );
}

function SymbolPayouts() {
  const { t } = useGameSession();
  const regular = PAYOUT_GROUPS.flatMap((group) =>
    group.symbols.filter((id) => id !== "wild")
  );
  const sections: {
    kind: "premium" | "regular" | "special";
    symbols: readonly PayingSymbol[];
  }[] = [
    {
      kind: "premium",
      symbols: regular.filter((id) => SYMBOL_KIND[id] === "premium"),
    },
    {
      kind: "regular",
      symbols: regular.filter((id) => SYMBOL_KIND[id] === "regular"),
    },
    { kind: "special", symbols: ["wild"] },
  ];
  return (
    <table className="paytable-payout-table">
      <caption className="sr-only">
        {t("sprint-royale.paytable.caption")}
      </caption>
      <colgroup>
        <col className="paytable-symbol-column" />
        <col />
        <col />
        <col />
      </colgroup>
      <thead>
        <tr>
          <th scope="col">{t("sprint-royale.paytable.symbol")}</th>
          {[3, 4, 5].map((count) => (
            <th scope="col" key={count}>
              {t("sprint-royale.paytable.match", { count })}
            </th>
          ))}
        </tr>
      </thead>
      {sections.map((section) => (
        <tbody key={section.kind} data-payout-section={section.kind}>
          <tr className="paytable-section-row">
            <th scope="rowgroup" colSpan={4}>
              {t(`sprint-royale.paytable.${section.kind}`)}
            </th>
          </tr>
          {section.symbols.map((id, index) => (
            <tr
              key={id}
              data-paytable-symbol={id}
              data-row-tone={index % 2 === 0 ? "dark" : "light"}
            >
              <th scope="row">
                <span className="paytable-symbol-label">
                  <SymbolArt id={id} />
                  <span>
                    {t(
                      id === "wild"
                        ? "sprint-royale.symbol.wild.full"
                        : `sprint-royale.symbol.${id}`
                    )}
                  </span>
                </span>
              </th>
              {([3, 4, 5] as const).map((count) => (
                <td data-match-count={count} key={count}>
                  {t("sprint-royale.paytable.times", {
                    value: PAYTABLE[id][count],
                  })}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      ))}
    </table>
  );
}

function Features() {
  const { t } = useGameSession();
  const rewards = BONUS.rewards.map(String);
  const vars = {
    scatters: RULES.scatterSymbols,
    spins: RULES.freeSpinCount,
    retrigger: RULES.freeSpinRetriggerCount,
    cap: RULES.maxFreeSpinsPerFeature,
    bonuses: RULES.bonusSymbols,
    picks: BONUS.selections,
    flags: BONUS.rewards.length,
    rewards: t("sprint-royale.feature.or", {
      list: rewards.slice(0, -1).join(", "),
      last: rewards.at(-1) ?? "",
    }),
  };
  const features = [
    { id: "wild", rules: 3 },
    { id: "scatter", rules: 4 },
    { id: "bonus", rules: 4 },
  ] as const;
  return (
    <div className="paytable-features">
      {features.map((feature) => (
        <article
          className="paytable-feature-card"
          key={feature.id}
          data-paytable-special={feature.id}
          tabIndex={0}
        >
          <div className="paytable-feature-emblem">
            <SymbolArt id={feature.id} />
          </div>
          <h3>{t(`sprint-royale.feature.${feature.id}.title`)}</h3>
          <h4>{t(`sprint-royale.feature.${feature.id}.name`)}</h4>
          <p>{t(`sprint-royale.feature.${feature.id}.description`)}</p>
          <ul>
            {Array.from({ length: feature.rules }, (_, index) => (
              <li key={index}>
                {t(
                  `sprint-royale.feature.${feature.id}.rule${index + 1}`,
                  vars
                )}
              </li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  );
}

function WinRules() {
  const { t } = useGameSession();
  const lines = PAYLINES.length;
  return (
    <div className="paytable-rules">
      <section className="paytable-layout-card">
        <h3>{t("sprint-royale.rules.layout")}</h3>
        <div
          className="paytable-reel-diagram"
          role="img"
          aria-label={t("sprint-royale.rules.diagram")}
        >
          {PAYLINES.map((line) => (
            <div
              className={`paytable-diagram-row ${line.id}`}
              key={line.id}
              data-paytable-line={line.id}
            >
              {line.rows.map((row, index) => (
                <span key={index}>{row + 1}</span>
              ))}
            </div>
          ))}
        </div>
        <h4>{t("sprint-royale.rules.grid")}</h4>
        <ul className="paytable-line-key">
          {(["middle", "top", "bottom"] as const).map((id) => {
            const line = PAYLINES.find((candidate) => candidate.id === id)!;
            return (
              <li className={id} key={id}>
                <span>{t(`sprint-royale.rules.line.${id}`)}</span>
                <strong>{line.rows.map((row) => row + 1).join("–")}</strong>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="paytable-winning-rules">
        <h3>{t("sprint-royale.rules.title")}</h3>
        {[1, 2, 3, 4, 5, 6].map((rule) => (
          <p key={rule}>
            <span>{String(rule).padStart(2, "0")}</span>
            {t(`sprint-royale.rules.${rule}`, { lines })}
          </p>
        ))}
        <div className="paytable-rule-note">
          {t("sprint-royale.rules.note", { lines })}
        </div>
      </section>
    </div>
  );
}

export function PaytablePanel({
  onClose,
  returnFocus,
}: {
  onClose: () => void;
  returnFocus: RefObject<HTMLButtonElement | null>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const tabButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const [tab, setTab] = useState(0);
  const close = usePanelClose(dialog, onClose);
  const { state, actions, t, art: url } = useGameSession();
  const draft = pendingBet(state.bet, state.betDraft);
  const bet = Number.isFinite(draft) ? draft : state.bet;
  useLayoutEffect(() => {
    // Game Information's tab gap, read in its own container: 2cqw inside the
    // wider Paytable would come out larger. A hidden probe shares its rules.
    const node = dialog.current;
    const reference = document.createElement("div");
    reference.className = "game-information";
    reference.setAttribute("aria-hidden", "true");
    reference.inert = true;
    Object.assign(reference.style, {
      position: "fixed",
      visibility: "hidden",
      height: "0",
      pointerEvents: "none",
    });
    const navigation = document.createElement("div");
    navigation.className = "information-tabs";
    reference.append(navigation);
    (node?.parentElement ?? document.body).append(reference);
    const syncGap = () =>
      node?.style.setProperty(
        "--paytable-tab-gap",
        getComputedStyle(navigation).columnGap
      );
    syncGap();
    const observer = new ResizeObserver(syncGap);
    observer.observe(reference);
    return () => {
      observer.disconnect();
      reference.remove();
    };
  }, []);
  useEffect(() => {
    const node = dialog.current;
    const launcher = returnFocus.current;
    node?.showModal();
    closeButton.current?.focus();
    return () => {
      node?.close();
      launcher?.focus();
    };
  }, [returnFocus]);
  const acceptedClose = () => {
    close();
    actions.buttonAccepted("paytable-close");
  };
  const background = (slot: string) => {
    const src = url(slot);
    return src ? `url("${src}")` : "none";
  };
  return (
    <dialog
      ref={dialog}
      className="paytable-panel sprint-panel"
      aria-labelledby="sprint-royale-paytable-title"
      style={
        {
          "--paytable-feature-card": background(art.featureCard),
          "--paytable-rule-row": background(art.ruleRow),
        } as CSSProperties
      }
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const nodes = [
          ...event.currentTarget.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [tabindex="0"]'
          ),
        ].filter(
          (node) => node.tabIndex >= 0 && node.getClientRects().length > 0
        );
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const r = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < r.left ||
          event.clientX > r.right ||
          event.clientY < r.top ||
          event.clientY > r.bottom
        )
          close();
      }}
    >
      <Art
        className="paytable-shell"
        slot={art.panel.slot}
        width={art.panel.width}
        height={art.panel.height}
        loading="eager"
      />
      <header className="paytable-heading">
        <div>
          <p>{t("sprint-royale.brand.caps")}</p>
          <h2 id="sprint-royale-paytable-title">
            {t("sprint-royale.paytable.title")}
          </h2>
        </div>
        <div className="paytable-current-bet">
          <span>{t("sprint-royale.paytable.currentBet")}</span>
          <strong data-paytable-current-bet>{formatChips(bet)}</strong>
        </div>
      </header>
      <button
        ref={closeButton}
        type="button"
        className="paytable-art-button paytable-close"
        aria-label={t("sprint-royale.paytable.close")}
        onClick={acceptedClose}
      >
        <ButtonArt name="close" />
      </button>
      <div
        className="information-tabs paytable-tabs"
        role="tablist"
        aria-label={t("sprint-royale.paytable.tabs")}
      >
        {tabs.map((id, index) => (
          <button
            key={id}
            type="button"
            role="tab"
            className={`information-button ${tab === index ? "information-tab-active" : ""}`}
            aria-selected={tab === index}
            tabIndex={tab === index ? 0 : -1}
            id={`sprint-royale-paytable-tab-${index}`}
            aria-controls={`sprint-royale-paytable-content-${index}`}
            ref={(node) => {
              tabButtons.current[index] = node;
            }}
            onClick={() => setTab(index)}
            onKeyDown={(event) => {
              const next = tabKey(event, index, tabs.length);
              if (next === null) return;
              setTab(next);
              tabButtons.current[next]?.focus();
            }}
          >
            <Art
              className="information-art information-tab-face"
              slot={(tab === index ? art.tabs.active : art.tabs.default).slot}
              width={560}
              height={104}
            />
            {tab !== index ? (
              <Art
                className="information-art information-hover"
                slot={art.tabs.hover.slot}
                width={560}
                height={104}
              />
            ) : null}
            <span>{t(`sprint-royale.paytable.tab.${id}`)}</span>
          </button>
        ))}
      </div>
      {tabs.map((id, index) => (
        <section
          key={id}
          className="paytable-content"
          role="tabpanel"
          id={`sprint-royale-paytable-content-${index}`}
          aria-labelledby={`sprint-royale-paytable-tab-${index}`}
          hidden={tab !== index}
          tabIndex={0}
        >
          <div className="paytable-content-enter">
            {index === 0 ? (
              <SymbolPayouts />
            ) : index === 1 ? (
              <Features />
            ) : (
              <WinRules />
            )}
          </div>
        </section>
      ))}
      <p className="paytable-info-strip">
        {t("sprint-royale.paytable.strip", { lines: PAYLINES.length })}
      </p>
      <footer className="paytable-footer">
        <span>{t("sprint-royale.paytable.grid")}</span>
        <button
          type="button"
          className="paytable-art-button paytable-back"
          onClick={acceptedClose}
        >
          <ButtonArt name="primary" />
          <span>{t("sprint-royale.paytable.back")}</span>
        </button>
      </footer>
    </dialog>
  );
}
