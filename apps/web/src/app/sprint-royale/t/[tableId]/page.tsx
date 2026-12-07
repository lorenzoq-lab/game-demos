// /sprint-royale/t/<tableId>: one sprint-royale table, in its skin.
import { tablePage } from "@/panel-host/game-page";
import { SprintRoyaleTable } from "../../SprintRoyaleTable";

export const dynamic = "force-dynamic";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ tableId: string }>;
  searchParams: Promise<{ skin?: string | string[] }>;
}) {
  const [{ tableId }, { skin }] = await Promise.all([params, searchParams]);
  return <SprintRoyaleTable {...tablePage("sprint-royale", tableId, skin)} />;
}
