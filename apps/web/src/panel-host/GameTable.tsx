"use client";
// A table's page: the game's panel, from the catalog's loaders, in the panel
// host. The panel's chunk starts loading as soon as the page does, beside the
// host's first poll; the host draws the panel only once that poll answers.
import { lazy, Suspense, type ComponentType } from "react";
import { panels } from "@game-demos/catalog/panels";
import type { PanelProps } from "@game-demos/shared/panel";
import { TableHost, type HostedTable } from "./TableHost";

type Panel = ComponentType<PanelProps<never>>;

const loaded = new Map<string, Panel>();

/** The game's panel, one lazy component per game so it loads once. */
function panelOf(slug: string): Panel {
  const known = loaded.get(slug);
  if (known) return known;
  const load = panels[slug];
  if (!load) throw new Error(`no panel in the catalog for ${slug}`);
  const pending = load();
  const Lazy = lazy(() => pending.then((Panel) => ({ default: Panel })));
  function GamePanel(props: PanelProps<never>) {
    return (
      <Suspense fallback={null}>
        <Lazy {...props} />
      </Suspense>
    );
  }
  loaded.set(slug, GamePanel);
  return GamePanel;
}

export function GameTable({ slug, ...table }: HostedTable & { slug: string }) {
  return <TableHost {...table} Panel={panelOf(slug)} />;
}
