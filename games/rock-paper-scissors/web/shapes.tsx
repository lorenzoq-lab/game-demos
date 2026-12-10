// The avatars' shapes and the cards' glyphs, ported from the prototype's
// apps/web/src/skins/avatar-shapes.ts and cards.ts. Decoration only: names
// come from the wording.
import type { Card } from "../rules/cards";
import type { PanelProps } from "@game-demos/shared/panel";
import type { Avatar } from "../rules/engine";
import type { RockPaperScissorsView } from "../rules/view";

export type T = PanelProps<RockPaperScissorsView>["t"];

export const CARD_GLYPHS: Readonly<Record<Card, string>> = {
  rock: "✊",
  paper: "✋",
  scissors: "✌️",
};

export function AvatarShape({
  avatar,
  size = 56,
}: {
  avatar: Avatar;
  size?: number;
}) {
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      aria-hidden="true"
      className="fill-(--game-avatar)"
      data-avatar={avatar}
    >
      {avatar === "circle" ? <circle cx="50" cy="50" r="38" /> : null}
      {avatar === "triangle" ? <polygon points="50,12 90,85 10,85" /> : null}
      {avatar === "square" ? (
        <rect x="16" y="16" width="68" height="68" rx="6" />
      ) : null}
    </svg>
  );
}
