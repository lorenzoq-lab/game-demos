// Sprint Royale's sprites: each sprite the panel draws, at its display size
// (slots-demo's 1× size: half the bitmap for the double-resolution files).
// assets/files.ts names each sprite's file; the layout is measured from
// these sizes, so a skin that swaps a file keeps its canvas.

export type UiSprite = {
  slot: string;
  width: number;
  height: number;
};

export type ButtonFrames = {
  default: UiSprite;
  hover: UiSprite;
  pressed: UiSprite;
  disabled?: UiSprite;
  active?: UiSprite;
  muted?: UiSprite;
  labeled?: UiSprite;
};

type FrameState =
  | "default"
  | "hover"
  | "pressed"
  | "disabled"
  | "active"
  | "muted";

const sprite = (slot: string, width: number, height: number): UiSprite => ({
  slot,
  width,
  height,
});

function frames(
  slot: string,
  size: number,
  states: readonly FrameState[]
): ButtonFrames {
  const result = {} as ButtonFrames;
  for (const state of states)
    result[state] = sprite(`${slot}-${state}`, size, size);
  return result;
}

export function scaleSprite(s: UiSprite, scale: number): UiSprite {
  return {
    slot: s.slot,
    width: Math.round(s.width * scale),
    height: Math.round(s.height * scale),
  };
}

const round = ["default", "hover", "pressed", "disabled"] as const;
const toggle = [...round, "active"] as const;

/** All state layers share this complete transparent canvas. Never trim a layer. */
export const stateCanvas = { width: 1000, height: 640 } as const;

const stateLayer = (state: string, name: string): UiSprite =>
  sprite(`state-${state}-${name}`, stateCanvas.width, stateCanvas.height);

/** Back-to-front order. */
export const stateArtwork = {
  bigWin: [
    "celebration",
    "shield",
    "ribbon",
    "trophy",
    "accent",
    "sparkles",
  ].map((name) => stateLayer("big-win", name)),
  bonus: ["celebration", "shield", "ribbon", "flags", "accent", "sparkles"].map(
    (name) => stateLayer("bonus", name)
  ),
  freeSpins: ["celebration", "shield", "ribbon", "track", "sparkles"].map(
    (name) => stateLayer("free-spins", name)
  ),
} as const;

/** The name a state layer goes by in the stylesheet: its slot's last word(s). */
export const layerName = (s: UiSprite): string =>
  s.slot.replace(/^state-(?:winning|big-win|bonus|free-spins)-/, "");

export const ui = {
  stadium: sprite("stadium", 1712, 912),
  logo: sprite("logo", 2416, 976),
  reels: {
    cabinet: sprite("reel-cabinet", 1586, 992),
    bed: sprite("reel-bed", 959, 505),
    lane: sprite("reel-lane", 197, 494),
  },
  panels: {
    console: sprite("panel-console", 1670, 283),
    balance: sprite("panel-balance", 307, 98),
    totalBet: sprite("panel-total-bet", 353, 98),
    win: sprite("panel-win", 239, 98),
    plinth: sprite("panel-plinth", 392, 55),
    strut: sprite("panel-strut", 42, 89),
  },
  badges: {
    ready: sprite("badge-ready", 270, 46),
    wild: sprite("badge-wild", 106, 53),
    scatter: sprite("badge-scatter", 160, 53),
    bonus: sprite("badge-bonus", 133, 53),
  },
  buttons: {
    information: frames("information", 80, round),
    bonusFlagSkin: sprite("flag-skin", 72, 72),
    playSkin: sprite("play-skin", 384, 384),
    spin: frames("spin", 192, round),
    paytable: {
      ...frames("paytable", 72, round),
      labeled: sprite("paytable-labeled", 112, 96),
    },
    turbo: {
      ...frames("turbo", 72, toggle),
      labeled: sprite("turbo-labeled", 112, 96),
    },
    autoplay: {
      ...frames("autoplay", 72, toggle),
      labeled: sprite("autoplay-labeled", 112, 96),
    },
    autoplayOptions: {
      5: frames("autoplay-5x", 72, toggle),
      10: frames("autoplay-10x", 72, toggle),
      25: frames("autoplay-25x", 72, toggle),
    },
    betMinus: frames("bet-minus", 72, round),
    betPlus: frames("bet-plus", 72, round),
    sound: frames("sound", 80, [...round, "muted"]),
    settings: frames("settings", 80, round),
    // Drawn on a tighter canvas than the other header buttons.
    tutorial: Object.fromEntries(
      round.map((state) => [state, sprite(`tutorial-${state}`, 64, 66)])
    ) as ButtonFrames,
  },
  effects: {
    halo: sprite("effect-halo", 197, 176),
    cellOutline: sprite("effect-cell-outline", 229, 208),
    winningLine: sprite("effect-winning-line", 605, 208),
    reelRim: sprite("effect-reel-rim", 197, 494),
  },
} as const;

/**
 * The three-reel win's vector layers, drawn as CSS backgrounds: each sprite's
 * file is set on the panel's root as `--sr-<slot>` (sprint-royale.css).
 */
export const threeReelArt = [
  "three-reel-backlight",
  "three-reel-wave-1",
  "three-reel-wave-2",
  "three-reel-grit",
  "three-reel-glint",
  "three-reel-payout-edges",
  "three-reel-payout-glint",
] as const;

/** Every sprite drawn as a CSS background, as `var(--sr-<slot>)`. */
export const cssArt = [
  ...threeReelArt,
  "chat-header",
  "paytable-feature-card",
  "paytable-rule-row",
] as const;

const states3 = (slot: string, width: number, height: number) => ({
  default: sprite(`${slot}-default`, width, height),
  hover: sprite(`${slot}-hover`, width, height),
  pressed: sprite(`${slot}-pressed`, width, height),
});

/** Game Information: its transparent canvases and half-resolution sizes. */
export const informationArt = {
  panel: sprite("info-panel", 960, 704),
  card: sprite("info-card", 424, 148),
  close: states3("info-close", 80, 80),
  primary: states3("info-primary", 220, 56),
  tabs: {
    default: sprite("info-tab-default", 280, 52),
    hover: sprite("info-tab-hover", 280, 52),
    active: sprite("info-tab-active", 280, 52),
  },
  icons: {
    spin: "icon-spin",
    betMinus: "icon-bet-minus",
    betPlus: "icon-bet-plus",
    autoplay: "icon-autoplay",
    turbo: "icon-turbo",
    paytable: "icon-paytable",
    sound: "icon-sound",
  },
} as const;

/** The paytable's art, at the bitmaps' own sizes. */
export const paytableArt = {
  panel: sprite("paytable-panel", 2128, 1488),
  close: states3("paytable-close", 160, 160),
  primary: states3("paytable-primary", 440, 112),
  tabs: {
    default: sprite("paytable-tab-default", 560, 104),
    hover: sprite("paytable-tab-hover", 560, 104),
    active: sprite("paytable-tab-active", 560, 104),
  },
  featureCard: "paytable-feature-card",
  ruleRow: "paytable-rule-row",
} as const;

/** The mock chat's art. */
export const chatArt = {
  panel: "chat-panel",
  header: "chat-header",
  launcher: {
    default: "chat-launcher-default",
    hover: "chat-launcher-hover",
    pressed: "chat-launcher-pressed",
    active: "chat-launcher-active",
  },
  send: {
    default: "chat-send-default",
    hover: "chat-send-hover",
    pressed: "chat-send-pressed",
    disabled: "chat-send-disabled",
  },
  close: "chat-close",
  /** Its baked-in count of three is for the mock's opening messages only. */
  unreadLauncher: "chat-launcher-unread",
  icons: {
    chat: "chat-icon-chat",
    flag: "chat-icon-flag",
    smile: "chat-icon-smile",
    loader: "chat-icon-loader",
    offline: "chat-icon-offline",
    retry: "chat-icon-retry",
    check: "chat-icon-check",
  },
} as const;

/** The sprite name of a symbol's picture. */
export const symbolSlot = (id: string): string => `symbol-${id}`;
