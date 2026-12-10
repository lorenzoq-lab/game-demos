// The games' panels, by slug, as loaders: each game's panel is its own chunk,
// and a table's page loads only its game's. Kept apart from index.ts because
// the service can't import React components.
import type { ComponentType } from "react";
import type { PanelProps } from "@game-demos/shared/panel";

/** Loads a game's panel. Any game's view fits `never`, the host passes its own. */
export type PanelLoader = () => Promise<ComponentType<PanelProps<never>>>;

export const panels: Readonly<Record<string, PanelLoader>> = {
  hello: () => import("@casino/game-hello/web").then((m) => m.HelloPanel),
  "live-roulette": () =>
    import("@casino/game-live-roulette/web").then((m) => m.LiveRoulettePanel),
  "sprint-royale": () =>
    import("@casino/game-sprint-royale/web").then((m) => m.SprintRoyalePanel),
  "rock-paper-scissors": () =>
    import("@casino/game-rock-paper-scissors/web").then(
      (m) => m.RockPaperScissorsPanel
    ),
};
