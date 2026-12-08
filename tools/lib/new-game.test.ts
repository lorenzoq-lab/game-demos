// The scaffold against the real template game and catalog: every edit finds
// its anchor, nothing of the template's name is left, and the catalog gains
// the new game's lines. Fails when the template changes under the scaffold.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { TEMPLATE_GAME } from "../../catalog/template";
import {
  catalogEdits,
  renameText,
  scaffoldFiles,
  skipped,
  slugNames,
} from "./new-game";

const root = join(import.meta.dirname, "..", "..");
const source = join(root, "games", TEMPLATE_GAME);

function read(
  dir: string,
  into: Record<string, string>
): Record<string, string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules") continue;
    const path = join(dir, entry.name);
    const rel = relative(source, path).replaceAll("\\", "/");
    if (entry.isDirectory()) {
      if (!skipped(`${rel}/`)) read(path, into);
    } else if (!skipped(rel)) into[rel] = readFileSync(path, "utf8");
  }
  return into;
}

describe("new:game", () => {
  it("names a slug in code", () => {
    expect(slugNames("dice-duel")).toEqual({
      camel: "diceDuel",
      pascal: "DiceDuel",
    });
    expect(
      renameText(
        'coinFlipPlugin CoinFlipPanel "coin-flip" coin-flip-1',
        "coin-flip",
        "dice-duel"
      )
    ).toBe('diceDuelPlugin DiceDuelPanel "dice-duel" dice-duel-1');
  });

  it("copies the template game under a new slug, without its asset files", () => {
    const { files, problems } = scaffoldFiles(
      read(source, {}),
      TEMPLATE_GAME,
      "dice-duel"
    );
    expect(problems).toEqual([]);
    const { pascal } = slugNames(TEMPLATE_GAME);
    for (const [path, text] of Object.entries(files)) {
      expect(path).not.toMatch(new RegExp(`${TEMPLATE_GAME}|${pascal}`));
      expect(text, path).not.toMatch(
        new RegExp(`${TEMPLATE_GAME}|${pascal}`, "i")
      );
      expect(text, path).not.toMatch(/assets\/keys|assets\.file\(/);
    }
    expect(files["web/DiceDuelPanel.tsx"]).toBeDefined();
    expect(files["NOTES.md"]).toMatch(/^# dice-duel: notes/);
    expect(JSON.parse(files["package.json"]!).name).toBe(
      "@casino/game-dice-duel"
    );
  });

  it("adds the new game's lines to the catalog", () => {
    const file = (name: string) =>
      readFileSync(join(root, "catalog", name), "utf8");
    const out = catalogEdits(
      {
        index: file("index.ts"),
        cards: file("cards.ts"),
        panels: file("panels.ts"),
        pkg: file("package.json"),
      },
      TEMPLATE_GAME,
      "dice-duel"
    );
    expect(out.problems).toEqual([]);
    expect(out.index).toMatch(/plugin: diceDuelPlugin,/);
    // A new game runs everywhere, even when its template is dev-only.
    const entry = out.index.slice(out.index.indexOf("plugin: diceDuelPlugin"));
    expect(entry.slice(0, entry.indexOf("}"))).not.toMatch(/devOnly/);
    expect(out.cards).toMatch(/"dice-duel": diceDuelThumbnail,/);
    expect(out.panels).toMatch(/m\.DiceDuelPanel/);
    expect(JSON.parse(out.pkg).dependencies["@casino/game-dice-duel"]).toBe(
      "*"
    );
  });
});
