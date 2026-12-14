"use client";
// A table's page: the game's panel, from the catalog's loaders, in the panel
// host. The panel's chunk starts loading as soon as the page does, beside the
// host's first poll; the host draws the panel only once that poll answers.
// A panel that opens another of the game's tables goes to that table's page.
import { lazy, Suspense, useMemo, type ComponentType } from "react";
import { useRouter } from "next/navigation";
import { panels } from "@game-demos/catalog/panels";
import type { PanelProps } from "@game-demos/shared/panel";
import { tableOpener } from "./open-table";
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

export function GameTable({
  slug,
  tableIds,
  ...table
}: HostedTable & { slug: string }) {
  const router = useRouter();
  const openTable = useMemo(
    () =>
      tableOpener(slug, tableIds, table.tableId, (path) => router.push(path)),
    [slug, tableIds, table.tableId, router]
  );
  return <TableHost {...table} Panel={panelOf(slug)} openTable={openTable} />;
}
