"use client";
// The console and the header: the artwork buttons, the Balance, Total Bet and
// Win readouts, Turbo, Autoplay and Spin, the logo, and the Information,
// Sound and Settings buttons (slots-demo's controls).
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { RULES } from "../rules/config";
import { canSpin } from "../rules/slots";
import { autoplayOptions, type AutoplayCount } from "./config";
import {
  formatChips,
  normalizeBetInput,
  parseBetInput,
  pendingBet,
} from "./format";
import { GameInformation } from "./Information";
import { box, consoleSpacing, layout, uiScale, type Rect } from "./layout";
import { PaytablePanel } from "./Paytable";
import { tutorialLauncherId } from "./Tutorial";
import { Art, UiImage, useGameSession } from "./session";
import { scaleSprite, ui, type ButtonFrames, type UiSprite } from "./sprites";

export type ArtworkButtonProps = Pick<
  ButtonHTMLAttributes<HTMLButtonElement>,
  | "id"
  | "onClick"
  | "onPointerEnter"
  | "onPointerLeave"
  | "onPointerDown"
  | "onPointerUp"
  | "onPointerCancel"
  | "onKeyDown"
  | "onKeyUp"
  | "onBlur"
  | "disabled"
  | "title"
  | "aria-pressed"
  | "aria-busy"
  | "aria-expanded"
  | "aria-describedby"
> & {
  label: string;
  frames: ButtonFrames;
  rect: Rect;
  /** Rest on the labelled bitmap; the state bitmaps share its box. */
  labeled?: boolean;
  zIndex?: number;
  /** A control whose use wakes the characters' idle timer. */
  activity?: boolean;
  /** Marks the Sound button, whose own click changes the sound setting. */
  soundToggle?: boolean;
  children?: ReactNode;
};

const frameClass = {
  default: "opacity-100 group-hover:opacity-0 group-active:opacity-0",
  hover: "opacity-0 group-hover:opacity-100 group-active:opacity-0",
  pressed: "opacity-0 group-active:opacity-100",
} as const;

function Frame({
  sprite,
  kind,
  matchBox,
}: {
  sprite: UiSprite;
  kind: keyof typeof frameClass;
  matchBox: boolean;
}) {
  const scaled = scaleSprite(sprite, uiScale);
  return (
    <Art
      slot={scaled.slot}
      width={scaled.width}
      height={scaled.height}
      className={`pointer-events-none absolute inset-0 h-full w-full ${frameClass[kind]}`}
      style={{
        objectFit: "contain",
        objectPosition: matchBox ? "center" : "center top",
      }}
    />
  );
}

export function ArtworkButton({
  label,
  frames,
  rect,
  labeled = false,
  zIndex = 26,
  activity = false,
  soundToggle = false,
  children,
  ...buttonProps
}: ArtworkButtonProps) {
  const face =
    buttonProps.disabled && frames.disabled
      ? frames.disabled
      : labeled && frames.labeled
        ? frames.labeled
        : frames.default;
  const faceMatchesBox = face.width / face.height === rect.width / rect.height;
  return (
    <button
      type="button"
      aria-label={label}
      data-character-activity={activity || undefined}
      data-sound-toggle={soundToggle || undefined}
      {...buttonProps}
      className={`sprint-artwork-button ${buttonProps.disabled ? "cursor-not-allowed" : "group cursor-pointer"} border-0 bg-transparent p-0`}
      style={box(rect, zIndex)}
    >
      {children ?? (
        <>
          <Frame sprite={face} kind="default" matchBox={faceMatchesBox} />
          {!buttonProps.disabled ? (
            <>
              <Frame
                sprite={frames.hover}
                kind="hover"
                matchBox={
                  frames.hover.width === face.width &&
                  frames.hover.height === face.height
                }
              />
              <Frame
                sprite={frames.pressed}
                kind="pressed"
                matchBox={
                  frames.pressed.width === face.width &&
                  frames.pressed.height === face.height
                }
              />
            </>
          ) : null}
        </>
      )}
    </button>
  );
}

type ToggleArtworkButtonProps = Pick<
  ArtworkButtonProps,
  | "id"
  | "label"
  | "frames"
  | "rect"
  | "onClick"
  | "disabled"
  | "title"
  | "activity"
> & { active: boolean };

/**
 * Turbo and Autoplay: 72×72 state canvases registered inside their 112×96
 * labelled artwork, whole and untrimmed.
 */
function ToggleArtworkButton({ active, ...props }: ToggleArtworkButtonProps) {
  const [hovered, setHovered] = useState(false);
  const [pointerPressed, setPointerPressed] = useState(false);
  const [keyboardPressed, setKeyboardPressed] = useState(false);
  // There is no active-hover art: a running toggle keeps its active face.
  const visual = props.disabled
    ? "disabled"
    : pointerPressed || keyboardPressed
      ? "pressed"
      : active
        ? "active"
        : hovered
          ? "hover"
          : "default";
  const labeled = props.frames.labeled;
  return (
    <ArtworkButton
      {...props}
      aria-pressed={active}
      onPointerEnter={(event) => {
        if (event.pointerType !== "touch") setHovered(true);
      }}
      onPointerLeave={() => {
        setHovered(false);
        setPointerPressed(false);
      }}
      onPointerDown={(event) => {
        if (event.button === 0) setPointerPressed(true);
      }}
      onPointerUp={() => setPointerPressed(false)}
      onPointerCancel={() => setPointerPressed(false)}
      onKeyDown={(event) => {
        if (event.key === " " || event.key === "Enter") {
          if (event.repeat) event.preventDefault();
          else setKeyboardPressed(true);
        }
      }}
      onKeyUp={(event) => {
        if (event.key === " " || event.key === "Enter")
          setKeyboardPressed(false);
      }}
      onBlur={() => {
        setPointerPressed(false);
        setKeyboardPressed(false);
      }}
    >
      {labeled ? (
        <Art
          slot={labeled.slot}
          width={labeled.width}
          height={labeled.height}
          loading="eager"
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
        />
      ) : null}
      <span
        data-toggle-visual={visual}
        className="pointer-events-none absolute"
        style={{
          // The default canvas sits on the icon in both labelled sprites at
          // x=20, y=-3, unscaled.
          left: `${(20 / 112) * 100}%`,
          top: `${(-3 / 96) * 100}%`,
          width: `${(72 / 112) * 100}%`,
          height: `${(72 / 96) * 100}%`,
        }}
      >
        {(["default", "hover", "pressed", "disabled", "active"] as const).map(
          (state) => {
            const sprite = props.frames[state];
            return sprite ? (
              <Art
                key={state}
                slot={sprite.slot}
                width={sprite.width}
                height={sprite.height}
                loading="eager"
                data-toggle-frame={state}
                className="absolute inset-0 h-full w-full object-contain"
                style={{
                  opacity:
                    visual === state && (state !== "default" || !labeled)
                      ? 1
                      : 0,
                }}
              />
            ) : null;
          }
        )}
      </span>
    </ArtworkButton>
  );
}

/** A readout's amount, counting up to a new value (presentation only). */
function AnimatedAmount({
  value,
  balance = false,
  winHighlight = false,
  winEvent = 0,
}: {
  value: number;
  balance?: boolean;
  winHighlight?: boolean;
  /** Counts the wins to highlight; each new count starts the highlight. */
  winEvent?: number;
}) {
  const node = useRef<HTMLParagraphElement>(null);
  const target = Math.round(value);
  const displayed = useRef(target);
  useLayoutEffect(() => {
    const element = node.current;
    if (!element) return;
    let frame = 0;
    const from = displayed.current;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const write = (chips: number) => {
      displayed.current = chips;
      element.textContent = formatChips(chips);
    };
    const snap = () => {
      cancelAnimationFrame(frame);
      write(target);
    };
    const visibility = () => {
      if (document.hidden) snap();
    };
    const preference = () => {
      if (reduced.matches) snap();
    };
    let glow: Animation | undefined;
    if (!winHighlight && target > from && !reduced.matches && !document.hidden)
      glow = element.animate(
        [
          { textShadow: "0 0 0 transparent" },
          {
            textShadow: "0 0 12px var(--game-gold)",
            color: "var(--game-gold)",
          },
          { textShadow: "0 0 0 transparent" },
        ],
        { duration: 700 }
      );
    if (
      reduced.matches ||
      document.hidden ||
      target === 0 ||
      from === target ||
      !Number.isSafeInteger(from) ||
      !Number.isSafeInteger(target)
    )
      snap();
    else {
      write(from);
      const start = performance.now();
      const step = (now: number) => {
        const progress = Math.max(0, Math.min(1, (now - start) / 420));
        write(Math.round(from + (target - from) * (1 - (1 - progress) ** 3)));
        if (progress < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }
    document.addEventListener("visibilitychange", visibility);
    reduced.addEventListener("change", preference);
    return () => {
      cancelAnimationFrame(frame);
      glow?.cancel();
      document.removeEventListener("visibilitychange", visibility);
      reduced.removeEventListener("change", preference);
    };
  }, [target, winHighlight]);
  useLayoutEffect(() => {
    const element = node.current;
    if (!element || !winHighlight || winEvent === 0) return;
    const normal = "var(--game-white)";
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // The Information and Paytable headings' cream; no glow.
    const emphasis = element.animate(
      [
        { color: normal, offset: 0, easing: "ease-out" },
        { color: "var(--game-cream)", offset: reduced ? 0 : 0.04 },
        { color: "var(--game-cream)", offset: 0.9, easing: "ease-in-out" },
        { color: normal, offset: 1 },
      ],
      { duration: 2000, easing: "linear" }
    );
    emphasis.id = "win-value-highlight";
    return () => emphasis.cancel();
  }, [winHighlight, winEvent]);
  return (
    <p
      ref={node}
      data-balance-chips={balance ? "" : undefined}
      data-amount-target={target}
      aria-label={formatChips(target)}
      className="text-(color:--game-white) text-[28px] leading-none font-bold whitespace-nowrap tabular-nums"
    >
      {formatChips(target)}
    </p>
  );
}

const readoutLabel =
  "text-(color:--game-white)/80 text-[15px] leading-none font-semibold tracking-[0.14em]";

function Readout({
  rect,
  sprite,
  label,
  children,
}: {
  rect: Rect;
  sprite: UiSprite;
  label: string;
  children: ReactNode;
}) {
  return (
    <div style={box(rect, 26)}>
      <UiImage
        sprite={{ slot: sprite.slot, width: rect.width, height: rect.height }}
      />
      <div
        className="absolute flex flex-col items-center justify-center text-center"
        style={{
          left: consoleSpacing.panelPad,
          right: consoleSpacing.panelPad,
          top: consoleSpacing.panelPad,
          bottom: consoleSpacing.panelPad,
          gap: consoleSpacing.labelGap,
        }}
      >
        <p className={readoutLabel}>{label}</p>
        {children}
      </div>
    </div>
  );
}

function BalanceDisplay() {
  const { state, t } = useGameSession();
  return (
    <Readout
      rect={layout.balance}
      sprite={ui.panels.balance}
      label={t("sprint-royale.console.balance")}
    >
      <AnimatedAmount value={state.balance ?? 0} balance />
    </Readout>
  );
}

function WinDisplay() {
  const { state, winEvent, t } = useGameSession();
  return (
    <Readout
      rect={layout.win}
      sprite={ui.panels.win}
      label={t("sprint-royale.console.win")}
    >
      <AnimatedAmount value={state.win} winHighlight winEvent={winEvent} />
    </Readout>
  );
}

function BetControls() {
  const { state, actions, t, tutorial, testingTool } = useGameSession();
  const invalid =
    state.betDraft !== null && parseBetInput(state.betDraft) === null;
  const steppedBet =
    state.betDraft === null
      ? state.bet
      : normalizeBetInput(state.betDraft, state.bet);
  const locked =
    (tutorial.active && !tutorial.canEditBet) ||
    testingTool.active ||
    state.status !== "idle" ||
    state.autoplay ||
    state.freeSpins !== null ||
    state.bonus !== null ||
    state.bonusQueue > 0;
  const displayedBet = state.betDraft ?? formatChips(state.bet);
  return (
    <>
      <div style={box(layout.totalBet, 26)}>
        <UiImage
          sprite={{
            slot: ui.panels.totalBet.slot,
            width: layout.totalBet.width,
            height: layout.totalBet.height,
          }}
        />
        <div
          className="absolute flex flex-col items-center justify-center text-center"
          style={{
            left: consoleSpacing.betTextInset,
            right: consoleSpacing.betTextInset,
            top: consoleSpacing.panelPad,
            bottom: consoleSpacing.panelPad,
            gap: consoleSpacing.labelGap,
          }}
        >
          <label htmlFor="sprint-royale-total-bet" className={readoutLabel}>
            {t("sprint-royale.console.totalBet")}
          </label>
          <div
            data-total-bet
            className="text-(color:--game-white) flex w-full min-w-0 items-center justify-center text-[28px] leading-none font-bold tabular-nums"
          >
            <input
              id="sprint-royale-total-bet"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              spellCheck={false}
              value={displayedBet}
              disabled={locked}
              aria-invalid={invalid}
              aria-describedby="sprint-royale-total-bet-help"
              data-character-activity
              onChange={(event) =>
                actions.editBet(event.target.value.replaceAll(",", ""))
              }
              onBlur={actions.commitBet}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === "Escape") {
                  event.preventDefault();
                  if (event.key === "Escape") actions.cancelBetEdit();
                  else actions.commitBet();
                  event.currentTarget.blur();
                }
              }}
              style={{
                width: `${Math.max(1, displayedBet.length)}ch`,
                maxWidth: "100%",
              }}
              className="sprint-bet-input text-(color:--game-white) min-w-0 rounded-sm border-0 bg-transparent p-0 text-center text-[28px] leading-none font-bold tabular-nums outline-none disabled:opacity-100"
            />
          </div>
          <span id="sprint-royale-total-bet-help" className="sr-only">
            {t("sprint-royale.bet.help", {
              min: formatChips(RULES.minimumBet),
            })}
          </span>
        </div>
      </div>
      <ArtworkButton
        label={t("sprint-royale.control.betDown")}
        frames={ui.buttons.betMinus}
        rect={layout.betMinus}
        zIndex={27}
        activity
        onClick={() => actions.changeBet(-1)}
        disabled={locked || steppedBet <= RULES.minimumBet}
      />
      <ArtworkButton
        label={t("sprint-royale.control.betUp")}
        frames={ui.buttons.betPlus}
        rect={layout.betPlus}
        zIndex={27}
        activity
        onClick={() => actions.changeBet(1)}
        disabled={locked || steppedBet >= RULES.maximumBet}
      />
    </>
  );
}

function TurboButton() {
  const { state, actions, t } = useGameSession();
  return (
    <ToggleArtworkButton
      label={t("sprint-royale.control.turbo")}
      frames={ui.buttons.turbo}
      rect={layout.turbo}
      activity
      onClick={actions.toggleTurbo}
      active={state.turbo}
      title={t(
        state.turbo ? "sprint-royale.turbo.on" : "sprint-royale.turbo.off"
      )}
    />
  );
}

function SpinButton() {
  const { state, actions, t, tutorial, testingTool } = useGameSession();
  const busy = state.status !== "idle";
  const bonusPending = state.bonus !== null || state.bonusQueue > 0;
  const bet = pendingBet(state.bet, state.betDraft);
  const affordable = state.balance !== null && canSpin(state.balance, bet);
  return (
    <ArtworkButton
      label={t("sprint-royale.control.spin")}
      frames={ui.buttons.spin}
      rect={layout.spin}
      zIndex={28}
      activity
      onClick={() => (tutorial.active ? tutorial.spin() : actions.spin())}
      aria-busy={busy}
      disabled={
        (tutorial.active && !tutorial.canSpin) ||
        testingTool.active ||
        busy ||
        state.autoplay ||
        state.freeSpins !== null ||
        bonusPending ||
        !affordable
      }
      title={t(
        tutorial.active
          ? "sprint-royale.tutorial.spinTitle"
          : testingTool.active
            ? "sprint-royale.dev.spinTitle"
            : bonusPending
              ? "sprint-royale.spin.bonus"
              : state.freeSpins
                ? "sprint-royale.spin.free"
                : busy
                  ? "sprint-royale.spin.busy"
                  : "sprint-royale.spin.ready"
      )}
    />
  );
}

function AutoSpinButton() {
  const { state, actions, t, tutorial, testingTool } = useGameSession();
  const [open, setOpen] = useState(false);
  const region = useRef<HTMLDivElement>(null);
  const launcher = useRef<HTMLDivElement>(null);
  const running = state.autoplay || state.autoplayStopping;
  const blocked =
    tutorial.active ||
    testingTool.active ||
    state.status !== "idle" ||
    state.freeSpins !== null ||
    state.bonus !== null ||
    state.bonusQueue > 0;
  const showSelection = open && !running && !blocked;
  const showPanel = open && (running || !blocked);
  const bet = pendingBet(state.bet, state.betDraft);
  const focusLauncher = () =>
    launcher.current?.querySelector("button")?.focus();

  useEffect(() => {
    if (!showPanel) return;
    const outside = (event: MouseEvent) => {
      if (
        event.target instanceof Node &&
        !region.current?.contains(event.target) &&
        !launcher.current?.contains(event.target)
      )
        setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        focusLauncher();
      }
    };
    document.addEventListener("click", outside, true);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("click", outside, true);
      document.removeEventListener("keydown", escape);
    };
  }, [showPanel]);

  function select(count: AutoplayCount) {
    // The controller checks the balance and the bet again at the time.
    if (actions.startAutoplay(count)) setOpen(false);
  }
  const total = state.autoplayTotal;
  const selectedArt = (autoplayOptions as readonly number[]).includes(total)
    ? ui.buttons.autoplayOptions[total as AutoplayCount].active
    : undefined;
  return (
    <>
      <div ref={launcher}>
        <ToggleArtworkButton
          label={t("sprint-royale.control.autoplay")}
          frames={ui.buttons.autoplay}
          rect={layout.autoplay}
          activity
          onClick={() => setOpen((value) => !value)}
          active={running || showSelection}
          disabled={!running && (blocked || !Number.isFinite(bet))}
        />
      </div>
      {showPanel ? (
        <div
          ref={region}
          role="region"
          aria-label={t(
            running
              ? "sprint-royale.autoplay.progress"
              : "sprint-royale.autoplay.options"
          )}
          className="autoplay-selector"
          style={box(
            {
              x: layout.autoplay.x + layout.autoplay.width - 354,
              y: layout.autoplay.y - 254,
              width: 354,
              height: 244,
            },
            40
          )}
        >
          <div className="autoplay-heading">
            <h2>{t("sprint-royale.autoplay.title")}</h2>
            <button
              type="button"
              className="sprint-text-button"
              aria-label={t("sprint-royale.autoplay.close")}
              onClick={() => {
                setOpen(false);
                focusLauncher();
              }}
            >
              ×
            </button>
          </div>
          {running ? (
            <div className="autoplay-progress">
              {selectedArt ? (
                <Art
                  slot={selectedArt.slot}
                  width={72}
                  height={72}
                  alt={t("sprint-royale.autoplay.selected", { count: total })}
                />
              ) : null}
              <div role="status" aria-live="polite">
                <strong data-autoplay-progress>
                  {state.autoplayCompleted} / {total}
                </strong>
                <p>
                  {state.autoplayStopping
                    ? t("sprint-royale.autoplay.stopping")
                    : t("sprint-royale.autoplay.remaining", {
                        count: state.autoplayRemaining,
                      })}
                </p>
              </div>
              <button
                type="button"
                className="autoplay-stop sprint-text-button"
                aria-label={t("sprint-royale.autoplay.stopLabel")}
                onClick={actions.stopAutoplay}
                disabled={state.autoplayStopping}
              >
                {t(
                  state.autoplayStopping
                    ? "sprint-royale.autoplay.stoppingButton"
                    : "sprint-royale.autoplay.stop"
                )}
              </button>
            </div>
          ) : (
            <>
              <p className="autoplay-instruction">
                {t("sprint-royale.autoplay.instruction")}
              </p>
              <div className="autoplay-options">
                {autoplayOptions.map((count) => {
                  const affordable = actions.canAffordAutoplay(bet, count);
                  return (
                    <div key={count} className="autoplay-option">
                      <div className="autoplay-option-art">
                        <ArtworkButton
                          label={t("sprint-royale.autoplay.option", { count })}
                          frames={ui.buttons.autoplayOptions[count]}
                          rect={{ x: 0, y: 0, width: 80, height: 80 }}
                          zIndex={1}
                          disabled={!affordable}
                          onClick={() => select(count)}
                          aria-describedby={`sprint-royale-autoplay-cost-${count}`}
                        />
                      </div>
                      <p id={`sprint-royale-autoplay-cost-${count}`}>
                        {Number.isFinite(bet)
                          ? t("sprint-royale.autoplay.cost", {
                              amount: formatChips(bet * count),
                            })
                          : t("sprint-royale.autoplay.invalid")}
                      </p>
                      {!affordable ? (
                        <p className="autoplay-unavailable">
                          {Number.isFinite(bet)
                            ? t("sprint-royale.autoplay.short")
                            : t("sprint-royale.autoplay.minimum", {
                                min: formatChips(RULES.minimumBet),
                              })}
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
              <p className="autoplay-note">
                {t("sprint-royale.autoplay.note")}
              </p>
            </>
          )}
        </div>
      ) : null}
    </>
  );
}

function PaytableButton() {
  const [open, setOpen] = useState(false);
  const launcher = useRef<HTMLButtonElement | null>(null);
  const { state, actions, t, portal } = useGameSession();
  return (
    <>
      <ToggleArtworkButton
        id="sprint-royale-paytable"
        label={t("sprint-royale.control.paytable")}
        frames={ui.buttons.paytable}
        rect={layout.paytable}
        active={false}
        activity
        onClick={(event) => {
          launcher.current = event.currentTarget;
          setOpen(true);
          actions.buttonAccepted("paytable");
        }}
        disabled={
          state.status !== "idle" ||
          state.autoplay ||
          state.freeSpins !== null ||
          state.bonus !== null ||
          state.bonusQueue > 0
        }
        aria-expanded={open}
      />
      {open && portal
        ? createPortal(
            <PaytablePanel
              onClose={() => setOpen(false)}
              returnFocus={launcher}
            />,
            portal
          )
        : null}
    </>
  );
}

function InformationButton() {
  const [open, setOpen] = useState(false);
  const launcher = useRef<HTMLButtonElement | null>(null);
  const { state, t, portal } = useGameSession();
  return (
    <>
      <ArtworkButton
        label={t("sprint-royale.control.information")}
        frames={ui.buttons.information}
        rect={layout.information}
        zIndex={31}
        disabled={
          state.status !== "idle" ||
          state.autoplay ||
          !!state.freeSpins ||
          !!state.bonus ||
          state.bonusQueue > 0
        }
        aria-expanded={open}
        onClick={(event) => {
          launcher.current = event.currentTarget;
          setOpen(true);
        }}
      />
      {open && portal
        ? createPortal(
            <GameInformation
              onClose={() => setOpen(false)}
              returnFocus={launcher}
            />,
            portal
          )
        : null}
    </>
  );
}

function SoundButton() {
  const { audio, audioState, t } = useGameSession();
  const muted = ui.buttons.sound.muted ?? ui.buttons.sound.default;
  // There is no muted hover or pressed art: the muted glyph stays, and the
  // button's own hover glow and press still show.
  const frames = audioState.enabled
    ? ui.buttons.sound
    : { ...ui.buttons.sound, default: muted, hover: muted, pressed: muted };
  const title = audioState.enabled
    ? audioState.status === "degraded"
      ? t("sprint-royale.sound.degraded")
      : audioState.status === "unavailable"
        ? t("sprint-royale.sound.unavailable")
        : audioState.status === "locked"
          ? t("sprint-royale.sound.locked")
          : t("sprint-royale.sound.on")
    : t("sprint-royale.sound.off");
  return (
    <ArtworkButton
      label={t("sprint-royale.control.sound")}
      frames={frames}
      rect={layout.sound}
      zIndex={31}
      activity
      soundToggle
      onClick={audio.toggleFromGesture}
      disabled={audioState.status === "preparing"}
      aria-pressed={audioState.enabled}
      title={title}
    />
  );
}

function SettingsButton() {
  const { t } = useGameSession();
  return (
    <ArtworkButton
      label={t("sprint-royale.control.settings")}
      frames={ui.buttons.settings}
      rect={layout.settings}
      zIndex={31}
      activity
    />
  );
}

function GameLogo() {
  const { t } = useGameSession();
  return (
    <div style={box(layout.logo, 30)}>
      <Art
        slot={ui.logo.slot}
        alt={t("sprint-royale.brand")}
        width={layout.logo.width}
        height={layout.logo.height}
        style={{
          display: "block",
          width: layout.logo.width,
          height: layout.logo.height,
          maxWidth: "none",
        }}
      />
    </div>
  );
}

function TutorialButton() {
  const { tutorial, t } = useGameSession();
  return (
    <ArtworkButton
      id={tutorialLauncherId}
      label={t("sprint-royale.tutorial.launcher")}
      frames={ui.buttons.tutorial}
      rect={layout.tutorial}
      zIndex={32}
      aria-expanded={tutorial.active}
      disabled={!tutorial.active && !tutorial.canEnter}
      title={t(
        tutorial.active
          ? "sprint-royale.tutorial.launcher.active"
          : tutorial.canEnter
            ? "sprint-royale.tutorial.launcher.ready"
            : "sprint-royale.tutorial.launcher.busy"
      )}
      onClick={tutorial.begin}
    />
  );
}

export function GameHeader() {
  return (
    <>
      <GameLogo />
      <TutorialButton />
      <InformationButton />
      <SoundButton />
      <SettingsButton />
    </>
  );
}

/** The cabinet's status plate: the same whatever the presentation. */
export function StatusReadout() {
  const { t } = useGameSession();
  return (
    <div
      data-cabinet-status
      className="pointer-events-none"
      style={box(layout.status, 21)}
    >
      <UiImage
        sprite={scaleSprite(ui.badges.ready, uiScale)}
        alt={t("sprint-royale.ready")}
      />
    </div>
  );
}

export function GameControls() {
  const { state } = useGameSession();
  return (
    <>
      <p className="sr-only" role="status" aria-live="polite">
        {state.notice}
      </p>
      {layout.struts.map((strut) => (
        <div
          key={strut.x}
          className="pointer-events-none"
          style={box(strut, 23)}
        >
          <UiImage
            sprite={{
              slot: ui.panels.strut.slot,
              width: strut.width,
              height: strut.height,
            }}
          />
        </div>
      ))}
      <div className="pointer-events-none" style={box(layout.console, 25)}>
        <UiImage
          sprite={{
            slot: ui.panels.console.slot,
            width: layout.console.width,
            height: layout.console.height,
          }}
        />
      </div>
      <PaytableButton />
      <BalanceDisplay />
      <BetControls />
      <WinDisplay />
      <TurboButton />
      <AutoSpinButton />
      <SpinButton />
    </>
  );
}
