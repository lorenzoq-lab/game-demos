"use client";
// The root error boundary (tech-core): a plain message and a way to recover.
// No error details reach the page.
import Link from "next/link";
import { useEffect } from "react";
import { en_US } from "@/i18n/en_US";
import { translator } from "@/i18n/t";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  const t = translator(en_US);
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main
      className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-16"
      data-testid="site.error"
    >
      <h1 className="font-display text-3xl">{t("site.error.title")}</h1>
      <p className="text-text-muted">{t("site.error.body")}</p>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={reset}
          className="min-h-11 rounded-sm bg-accent px-4 text-accent-text"
        >
          {t("site.error.retry")}
        </button>
        <Link
          href="/"
          className="flex min-h-11 items-center px-2 text-accent underline"
        >
          {t("site.host.back")}
        </Link>
      </div>
    </main>
  );
}
