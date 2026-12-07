"use client";
// hello's panel in the panel host (a client file, so the panel component can
// be handed to the host).
import { HelloPanel } from "@casino/game-hello/web";
import { TableHost, type HostedTable } from "@/panel-host/TableHost";

export function HelloTable(props: HostedTable) {
  return <TableHost {...props} Panel={HelloPanel} />;
}
