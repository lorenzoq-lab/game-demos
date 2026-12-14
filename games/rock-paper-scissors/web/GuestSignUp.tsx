"use client";
// Taking a seat: "Play as guest" rolls a random name and avatar (either can
// be rolled again or the avatar picked), then "Sign up (guest account)" sits
// the guest down with them. The profile is the game's own, kept at the
// table; the site's guest session is untouched.
import { useState } from "react";
import { AVATARS, type Avatar, type Profile } from "../rules/engine";
import { lettering } from "./art";
import { glassCard, goldButton, plateButton, tile } from "./look";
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
    <div className={glassCard} data-testid="rock-paper-scissors.signup">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className={`${lettering} text-xl normal-case`}>
          {t("rock-paper-scissors.signup.title", { seat: seat + 1 })}
        </h2>
        <button type="button" onClick={onClose} className={plateButton}>
          {t("rock-paper-scissors.close")}
        </button>
      </div>
      {profile === null ? (
        <button
          type="button"
          onClick={roll}
          className={goldButton}
          data-testid="rock-paper-scissors.signup.guest"
        >
          {t("rock-paper-scissors.signup.guest")}
        </button>
      ) : (
        <>
          <div className="flex items-center gap-4">
            <AvatarShape avatar={profile.avatar} size={64} />
            <div className="flex flex-col gap-1">
              <span className="text-sm font-bold text-text-muted">
                {t("rock-paper-scissors.signup.youAre")}
              </span>
              <span
                className={`${lettering} text-2xl normal-case`}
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
              className={plateButton}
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
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-lg p-1 transition-[filter] hover:brightness-125"
                  style={tile(profile.avatar === a)}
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
            className={goldButton}
            data-sound="heavy"
            data-testid="rock-paper-scissors.signup.confirm"
          >
            {t("rock-paper-scissors.signup.confirm")}
          </button>
        </>
      )}
    </div>
  );
}
