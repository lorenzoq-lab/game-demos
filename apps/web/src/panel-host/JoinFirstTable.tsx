"use client";
// /<slug>: sends the player to the game's first table with a free seat
// (/<slug>/t/<tableId>), or says every table is full.
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { en_US } from "@/i18n/en_US";
import { translator } from "@/i18n/t";
import { listTables } from "./api";

export function JoinFirstTable({
  slug,
  game,
  tableIds,
}: {
  slug: string;
  game: string;
  tableIds: string[];
}) {
  const router = useRouter();
  const [state, setState] = useState<"joining" | "full" | "offline">("joining");
  const t = translator(en_US);

  useEffect(() => {
    let stopped = false;
    listTables()
      .then((tables) => {
        if (stopped) return;
        const free = tables.find(
          (s) =>
            s.game === game && tableIds.includes(s.id) && s.seated < s.seats
        );
        if (free) router.replace(`/${slug}/t/${free.id}`);
        else setState("full");
      })
      .catch(() => {
        if (!stopped) setState("offline");
      });
    return () => {
      stopped = true;
    };
  }, [router, slug, game, tableIds]);

  const key = {
    joining: "site.host.joining",
    full: "site.host.full",
    offline: "site.host.offline",
  }[state];
  return (
    <main className="mx-auto max-w-xl px-4 py-16" data-testid="host.join">
      <p role="status" className="text-lg">
        {t(key)}
      </p>
    </main>
  );
}
