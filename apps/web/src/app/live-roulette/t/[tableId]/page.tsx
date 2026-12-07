// /live-roulette/t/<tableId>: one live-roulette table, in its skin.
import { tablePage } from "@/panel-host/game-page";
import { LiveRouletteTable } from "../../LiveRouletteTable";

export const dynamic = "force-dynamic";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ tableId: string }>;
  searchParams: Promise<{ skin?: string | string[] }>;
}) {
  const [{ tableId }, { skin }] = await Promise.all([params, searchParams]);
  return <LiveRouletteTable {...tablePage("live-roulette", tableId, skin)} />;
}
