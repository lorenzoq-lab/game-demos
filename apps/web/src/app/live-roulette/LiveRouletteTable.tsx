"use client";
// live-roulette's panel in the panel host (a client file, so the panel
// component can be handed to the host).
import { LiveRoulettePanel } from "@casino/game-live-roulette/web";
import { TableHost, type HostedTable } from "@/panel-host/TableHost";

export function LiveRouletteTable(props: HostedTable) {
  return <TableHost {...props} Panel={LiveRoulettePanel} />;
}
