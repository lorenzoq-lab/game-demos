// /<slug>/t/<tableId>: one of the game's tables, in its skin.
import { GameTable } from "@/panel-host/GameTable";
import { tablePage } from "@/panel-host/game-page";

export const dynamic = "force-dynamic";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; tableId: string }>;
  searchParams: Promise<{ skin?: string | string[] }>;
}) {
  const [{ slug, tableId }, { skin }] = await Promise.all([
    params,
    searchParams,
  ]);
  return <GameTable slug={slug} {...tablePage(slug, tableId, skin)} />;
}
