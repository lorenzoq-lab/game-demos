"use client";
// sprint-royale's panel in the panel host (a client file, so the panel
// component can be handed to the host).
import { SprintRoyalePanel } from "@casino/game-sprint-royale/web";
import { TableHost, type HostedTable } from "@/panel-host/TableHost";

export function SprintRoyaleTable(props: HostedTable) {
  return <TableHost {...props} Panel={SprintRoyalePanel} />;
}
