"use client";
// The welcome screen (slots-demo's): the logo, the tagline and Play over the
// stadium. Play starts the sound (a click lets the browser play it) and
// opens the game once its first screen is ready; until then it shows the
// loading progress, or Retry when the artwork can't load.
import type { EntryProgress } from "./entry";
import { Art, useGameSession } from "./session";
import { ui } from "./sprites";
import "./welcome.css";

export function WelcomeScreen({
  onPlay,
  onRetry,
  loading,
}: {
  onPlay: () => void;
  onRetry: () => void;
  /** Null until Play is pressed. */
  loading: EntryProgress | null;
}) {
  const { t } = useGameSession();
  return (
    <section
      className="sprint-welcome"
      aria-label={t("sprint-royale.welcome.label")}
    >
      <div aria-hidden="true" className="sprint-welcome-backdrop">
        <Art slot={ui.stadium.slot} />
      </div>
      <div className="sprint-welcome-content">
        <Art
          slot={ui.logo.slot}
          className="sprint-welcome-logo"
          alt={t("sprint-royale.brand")}
          fetchPriority="high"
        />
        <h1 className="sprint-welcome-tagline">
          {t("sprint-royale.welcome.tagline")}
        </h1>
        {!loading ? (
          <button
            type="button"
            className="sprint-welcome-play"
            onClick={onPlay}
            aria-label={t("sprint-royale.welcome.playLabel")}
          >
            <Art slot={ui.buttons.playSkin.slot} />
            <span>{t("sprint-royale.welcome.play")}</span>
          </button>
        ) : (
          <div className="sprint-welcome-loading">
            {loading.status === "error" ? (
              <>
                <p role="alert">{t("sprint-royale.welcome.error")}</p>
                <button
                  type="button"
                  className="sprint-text-button"
                  onClick={onRetry}
                >
                  {t("sprint-royale.welcome.retry")}
                </button>
              </>
            ) : (
              <>
                <p id="sprint-loading-label" role="status">
                  {t("sprint-royale.welcome.loading")}
                </p>
                <progress
                  aria-labelledby="sprint-loading-label"
                  max={loading.total || 1}
                  value={
                    loading.total && loading.loaded < loading.total
                      ? loading.loaded
                      : undefined
                  }
                />
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
