// The hub cards' images, by slug: kept apart from index.ts because the service
// can't import images. Next bundles them.
import helloThumbnail from "@casino/game-hello/thumbnail.svg";
import rockPaperScissorsThumbnail from "@casino/game-rock-paper-scissors/thumbnail.svg";
import liveRouletteThumbnail from "@casino/game-live-roulette/thumbnail.svg";
import sprintRoyaleThumbnail from "@casino/game-sprint-royale/thumbnail.svg";

export interface CardImage {
  src: string;
  width: number;
  height: number;
}

export const thumbnails: Readonly<Record<string, CardImage>> = {
  hello: helloThumbnail,
  "live-roulette": liveRouletteThumbnail,
  "sprint-royale": sprintRoyaleThumbnail,
  "rock-paper-scissors": rockPaperScissorsThumbnail,
};
