// The game hub: one card per enabled, listed game, by order then title. A
// server component reading the catalog and GAMES_ENABLED at request time.
import Image from "next/image";
import Link from "next/link";
import { thumbnails } from "@game-demos/catalog/cards";
import { hubGames } from "@game-demos/shared/hub";
import { enabled, siteT } from "@/games";

export const dynamic = "force-dynamic";

export default function HubPage() {
  const t = siteT();
  const games = hubGames(enabled(), (g) => t(g.meta.titleKey));

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-10">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-4xl">{t("site.hub.title")}</h1>
        <p className="text-text-muted">{t("site.hub.intro")}</p>
      </header>
      {games.length === 0 ? (
        <p className="text-text-muted">{t("site.hub.empty")}</p>
      ) : (
        <ul
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          data-testid="hub.games"
        >
          {games.map(({ meta }) => {
            const thumbnail = thumbnails[meta.slug];
            return (
              <li key={meta.slug} data-testid={`hub.game.${meta.slug}`}>
                <Link
                  href={`/${meta.slug}`}
                  className="flex h-full flex-col overflow-hidden rounded-lg border border-border bg-surface transition-colors duration-fast hover:border-accent"
                >
                  {thumbnail ? (
                    <Image
                      src={thumbnail}
                      alt=""
                      className="aspect-video w-full object-cover"
                      priority
                    />
                  ) : null}
                  <div className="flex flex-1 flex-col gap-2 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-xl">
                        {t(meta.titleKey)}
                      </h2>
                      <span className="rounded-sm border border-border px-2 py-0.5 text-sm text-text-muted">
                        {t(
                          meta.mode === "single"
                            ? "site.hub.single"
                            : "site.hub.multi"
                        )}
                      </span>
                    </div>
                    <p className="text-text-muted">{t(meta.summaryKey)}</p>
                    <span className="mt-auto text-accent">
                      {t("site.hub.play")} →
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
