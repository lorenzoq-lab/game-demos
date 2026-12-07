// The root not-found page (tech-core), also shown for disabled games.
import Link from "next/link";
import { en_US } from "@/i18n/en_US";
import { translator } from "@/i18n/t";

export default function NotFound() {
  const t = translator(en_US);
  return (
    <main
      className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-16"
      data-testid="site.notFound"
    >
      <h1 className="font-display text-3xl">{t("site.notFound.title")}</h1>
      <p className="text-text-muted">{t("site.notFound.body")}</p>
      <Link href="/" className="text-accent underline">
        {t("site.host.back")}
      </Link>
    </main>
  );
}
