// The real catalog passes every check: slugs, tables, skins (with contrast in
// the site's light and dark), wording, and its route files.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { manifestProblem, type Manifest } from "@game-demos/shared/assets";
import { catalogProblems, pinProblem } from "@game-demos/shared/game";
import { routeProblems } from "@game-demos/shared/routes";
import { siteDark, siteLight } from "@game-demos/shared/site";
import { games } from "./index";

describe("catalog", () => {
  it("has valid games", () => {
    expect(catalogProblems(games, siteLight)).toEqual([]);
    expect(catalogProblems(games, siteDark)).toEqual([]);
  });

  it("has every game's route files and no reserved paths", () => {
    const appDir = fileURLToPath(
      new URL("../apps/web/src/app", import.meta.url)
    );
    expect(
      routeProblems(
        appDir,
        games.map((g) => g.meta.slug)
      )
    ).toEqual([]);
  });

  it("pins each game's assets to its keys", () => {
    const sha256 = (t: string) => createHash("sha256").update(t).digest("hex");
    for (const game of games) {
      if (game.assets) expect(pinProblem(game.assets, sha256)).toBeNull();
    }
  });

  // Only where the pinned version has been built here (npm run assets:build):
  // a fresh clone has no dist/media.
  it("finds every key in the pinned version's manifest, when it is built", () => {
    for (const { meta, assets } of games) {
      if (!assets) continue;
      const path = fileURLToPath(
        new URL(
          `../dist/media/${meta.slug}/${assets.lock.version}/manifest.json`,
          import.meta.url
        )
      );
      if (!existsSync(path)) continue;
      const manifest = JSON.parse(readFileSync(path, "utf8")) as Manifest;
      expect(manifestProblem(manifest, meta.slug, assets.lock)).toBeNull();
      expect(assets.keys.filter((k) => !manifest.files[k])).toEqual([]);
    }
  });
});
