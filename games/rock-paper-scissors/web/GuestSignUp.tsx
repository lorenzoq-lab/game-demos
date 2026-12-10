"use client";
// Taking a seat: "Play as guest" rolls a random name and avatar (either can
// be rolled again or the avatar picked), then "Sign up (guest account)" sits
// the guest down with them. The profile is the game's own, kept at the
// table; the site's guest session is untouched.
import { useState } from "react";
import { AVATARS, type Avatar, type Profile } from "../rules/engine";
import { randomAvatar, randomName } from "./names";
import { AvatarShape, type T } from "./shapes";

export function GuestSignUp({
  seat,
  remembered,
  busy,
  onSignUp,
  onClose,
  t,
}: {
  seat: number;
  /** The profile this tab signed up with before, if any. */
  remembered: Profile | null;
  busy: boolean;
  onSignUp: (profile: Profile) => void;
  onClose: () => void;
  t: T;
}) {
  const [profile, setProfile] = useState<Profile | null>(remembered);
  const roll = () => setProfile({ name: randomName(), avatar: randomAvatar() });
  const setAvatar = (avatar: Avatar) =>
    setProfile((p) => (p ? { ...p, avatar } : p));

  return (
    <div
      className="flex flex-col gap-4 rounded-md border border-accent bg-surface p-4"
      data-testid="rock-paper-scissors.signup"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-display text-xl">
          {t("rock-paper-scissors.signup.title", { seat: seat + 1 })}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="min-h-11 rounded-sm px-3 text-text-muted"
        >
          {t("rock-paper-scissors.close")}
        </button>
      </div>
      {profile === null ? (
        <button
          type="button"
          onClick={roll}
          className="min-h-11 rounded-sm bg-accent px-4 text-accent-text"
          data-testid="rock-paper-scissors.signup.guest"
        >
          {t("rock-paper-scissors.signup.guest")}
        </button>
      ) : (
        <>
          <div className="flex items-center gap-4">
            <AvatarShape avatar={profile.avatar} size={64} />
            <div className="flex flex-col gap-1">
              <span className="text-sm text-text-muted">
                {t("rock-paper-scissors.signup.youAre")}
              </span>
              <span
                className="font-display text-2xl"
                data-testid="rock-paper-scissors.signup.name"
              >
                {profile.name}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={roll}
              className="min-h-11 rounded-sm border border-border px-3"
              data-testid="rock-paper-scissors.signup.reroll"
            >
              {t("rock-paper-scissors.signup.reroll")}
            </button>
            <fieldset className="flex items-center gap-2">
              <legend className="sr-only">
                {t("rock-paper-scissors.avatar.pick")}
              </legend>
              {AVATARS.map((a) => (
                <button
                  key={a}
                  type="button"
                  aria-pressed={profile.avatar === a}
                  aria-label={t(`rock-paper-scissors.avatar.${a}`)}
                  onClick={() => setAvatar(a)}
                  className={`flex min-h-11 min-w-11 items-center justify-center rounded-sm border p-1 ${
                    profile.avatar === a
                      ? "border-accent bg-surface-raised"
                      : "border-border"
                  }`}
                >
                  <AvatarShape avatar={a} size={28} />
                </button>
              ))}
            </fieldset>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => onSignUp(profile)}
            className="min-h-11 rounded-sm bg-accent px-4 text-accent-text disabled:opacity-60"
            data-testid="rock-paper-scissors.signup.confirm"
          >
            {t("rock-paper-scissors.signup.confirm")}
          </button>
        </>
      )}
    </div>
  );
}
