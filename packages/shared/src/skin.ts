// Game skins: looks a table or a deployment picks for a game. A skin names the
// tokens, wording, sounds, art and game colours it changes; the game's default
// skin fills every slot, and the chosen skin overrides it by name
// (ARCHITECTURE.md, 15).
import {
  COLOR_TOKENS,
  CONTRAST_PAIRS,
  contrast,
  isHexColor,
  MIN_CONTRAST,
  TOKEN_NAMES,
  type TokenName,
  type Tokens,
} from "./tokens";

export interface Skin {
  id: string;
  /** i18n key of the skin's name. */
  nameKey: string;
  tokens?: Partial<Record<TokenName, string>>;
  /** Overrides of the game's own i18n keys (its brand line, say). */
  wording?: Readonly<Record<string, string>>;
  /** Sound cue -> asset key. */
  sounds?: Readonly<Record<string, string>>;
  /** Art slot -> asset key. */
  art?: Readonly<Record<string, string>>;
  /** Asset key -> the asset key this skin uses in its place (a night felt for the day one). */
  files?: Readonly<Record<string, string>>;
  /**
   * Colour slot -> #rrggbb: the game's own colours beyond the tokens (a
   * roulette pocket's red, a chip's face). The page sets each as the CSS
   * variable --game-<slot>, which the panel uses.
   */
  colors?: Readonly<Record<string, string>>;
}

/** A game's skins: the default fills every slot; the others change some. */
export interface GameSkins {
  default: Skin;
  others: readonly Skin[];
  artSlots: readonly string[];
  soundSlots: readonly string[];
  colorSlots: readonly string[];
}

export const defineSkin = (skin: Skin): Skin => skin;

export const DEFAULT_SKIN = "default";

/** A skin resolved for one table's page: every token, slot and override. */
export interface ResolvedSkin {
  id: string;
  tokens: Tokens;
  wording: Record<string, string>;
  sounds: Record<string, string>;
  art: Record<string, string>;
  files: Record<string, string>;
  colors: Record<string, string>;
}

export function skinIds(skins: GameSkins): string[] {
  return [skins.default.id, ...skins.others.map((s) => s.id)];
}

export function findSkin(skins: GameSkins, id: string): Skin | undefined {
  return id === skins.default.id
    ? skins.default
    : skins.others.find((s) => s.id === id);
}

/**
 * Which skin a table's page uses: the first valid one of the preview
 * (`?skin=`), the table's, the deployment's (GAME_SKINS), then the default.
 * Unknown ids are skipped here; checkGame refuses them in the table list and
 * the service refuses them in GAME_SKINS.
 */
export function chooseSkin(
  skins: GameSkins,
  choices: {
    preview?: string | null;
    table?: string | null;
    deployment?: string | null;
  }
): Skin {
  for (const id of [choices.preview, choices.table, choices.deployment]) {
    if (id) {
      const skin = findSkin(skins, id);
      if (skin) return skin;
    }
  }
  return skins.default;
}

/** The site's tokens, then the game's default skin, then the chosen skin. */
export function resolveSkin(
  site: Tokens,
  skins: GameSkins,
  chosen: Skin
): ResolvedSkin {
  const base = skins.default;
  return {
    id: chosen.id,
    tokens: { ...site, ...base.tokens, ...chosen.tokens },
    wording: { ...base.wording, ...chosen.wording },
    sounds: { ...base.sounds, ...chosen.sounds },
    art: { ...base.art, ...chosen.art },
    files: { ...base.files, ...chosen.files },
    colors: { ...base.colors, ...chosen.colors },
  };
}

/** A colour slot's name: lowercase words joined by hyphens. */
const SLOT = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

/** The CSS custom property that carries a game's colour slot. */
export const gameColorVar = (slot: string): string => `--game-${slot}`;

/** A skin's game colours as CSS custom properties, for a style attribute. */
export function colorsToCss(
  colors: Readonly<Record<string, string>>
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(colors).map(([slot, value]) => [gameColorVar(slot), value])
  );
}

/** Everything wrong with a game's skins, given the game's own i18n keys. */
export function skinProblems(
  skins: GameSkins,
  gameKeys: ReadonlySet<string>,
  site: Tokens
): string[] {
  const problems: string[] = [];
  const all = [skins.default, ...skins.others];
  const ids = new Set<string>();
  if (skins.default.id !== "default") {
    problems.push(`the default skin's id is ${skins.default.id}, not default`);
  }
  for (const skin of all) {
    const at = `skin ${skin.id}`;
    if (ids.has(skin.id)) problems.push(`${at}: two skins have this id`);
    ids.add(skin.id);
    if (!gameKeys.has(skin.nameKey)) {
      problems.push(
        `${at}: name key ${skin.nameKey} is not in the game's dictionary`
      );
    }
    for (const [name, value] of Object.entries(skin.tokens ?? {})) {
      if (!(TOKEN_NAMES as readonly string[]).includes(name)) {
        problems.push(`${at}: unknown token ${name}`);
      } else if (
        (COLOR_TOKENS as readonly string[]).includes(name) &&
        !isHexColor(value)
      ) {
        problems.push(
          `${at}: colour token ${name} must be #rrggbb, not ${value}`
        );
      }
    }
    for (const key of Object.keys(skin.wording ?? {})) {
      if (!gameKeys.has(key))
        problems.push(`${at}: unknown wording key ${key}`);
    }
    for (const slot of Object.keys(skin.art ?? {})) {
      if (!skins.artSlots.includes(slot))
        problems.push(`${at}: unknown art slot ${slot}`);
    }
    for (const cue of Object.keys(skin.sounds ?? {})) {
      if (!skins.soundSlots.includes(cue))
        problems.push(`${at}: unknown sound cue ${cue}`);
    }
    for (const [slot, value] of Object.entries(skin.colors ?? {})) {
      if (!skins.colorSlots.includes(slot))
        problems.push(`${at}: unknown colour slot ${slot}`);
      else if (!isHexColor(value))
        problems.push(
          `${at}: colour slot ${slot} must be #rrggbb, not ${value}`
        );
    }
    const tokens = resolveSkin(site, skins, skin).tokens;
    for (const [fg, bg] of CONTRAST_PAIRS) {
      const ratio = contrast(tokens[fg], tokens[bg]);
      if (ratio < MIN_CONTRAST) {
        problems.push(
          `${at}: ${fg} on ${bg} is ${ratio.toFixed(2)}:1, under ${MIN_CONTRAST}:1`
        );
      }
    }
  }
  // A game's look doesn't follow the site's light or dark mode: its default
  // skin sets every colour.
  for (const name of COLOR_TOKENS) {
    if (!skins.default.tokens?.[name])
      problems.push(`default skin: colour token ${name} is not set`);
  }
  for (const slot of skins.artSlots) {
    if (!skins.default.art?.[slot])
      problems.push(`default skin: art slot ${slot} is empty`);
  }
  for (const cue of skins.soundSlots) {
    if (!skins.default.sounds?.[cue])
      problems.push(`default skin: sound cue ${cue} is empty`);
  }
  for (const slot of skins.colorSlots) {
    if (!SLOT.test(slot))
      problems.push(`colour slot ${slot}: use lowercase words and hyphens`);
    if (!skins.default.colors?.[slot])
      problems.push(`default skin: colour slot ${slot} is empty`);
  }
  return problems;
}
