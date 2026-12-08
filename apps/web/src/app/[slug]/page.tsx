// /<slug>: joins the game's first table with a free seat (404 for a slug the
// catalog doesn't have, or has disabled).
import { JoinFirstTable } from "@/panel-host/JoinFirstTable";
import { lobbyPage } from "@/panel-host/game-page";

export const dynamic = "force-dynamic";

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <JoinFirstTable {...lobbyPage(slug)} />;
}
