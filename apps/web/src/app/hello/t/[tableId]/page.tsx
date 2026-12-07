// /hello/t/<tableId>: one hello table, in its skin.
import { tablePage } from "@/panel-host/game-page";
import { HelloTable } from "../../HelloTable";

export const dynamic = "force-dynamic";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ tableId: string }>;
  searchParams: Promise<{ skin?: string | string[] }>;
}) {
  const [{ tableId }, { skin }] = await Promise.all([params, searchParams]);
  return <HelloTable {...tablePage("hello", tableId, skin)} />;
}
