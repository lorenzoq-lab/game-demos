// /live-roulette: joins live-roulette's first table with a free seat.
import { JoinFirstTable } from "@/panel-host/JoinFirstTable";
import { lobbyPage } from "@/panel-host/game-page";

export const dynamic = "force-dynamic";

export default function Page() {
  return <JoinFirstTable {...lobbyPage("live-roulette")} />;
}
