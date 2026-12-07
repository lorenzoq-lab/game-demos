// /sprint-royale: joins sprint-royale's first table with a free machine.
import { JoinFirstTable } from "@/panel-host/JoinFirstTable";
import { lobbyPage } from "@/panel-host/game-page";

export const dynamic = "force-dynamic";

export default function Page() {
  return <JoinFirstTable {...lobbyPage("sprint-royale")} />;
}
