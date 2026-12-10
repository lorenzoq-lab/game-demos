// Random guest names for the sign-up: an adjective, an animal and two digits,
// such as SwiftOtter42. Always within the table's name rules (3 to 20
// letters and digits).
import { AVATARS, type Avatar } from "../rules/engine";

const ADJECTIVES = [
  "Swift",
  "Brave",
  "Calm",
  "Clever",
  "Lucky",
  "Bold",
  "Quiet",
  "Sly",
  "Sunny",
  "Rapid",
  "Mighty",
  "Witty",
  "Nimble",
  "Jolly",
  "Steady",
  "Fierce",
] as const;

const ANIMALS = [
  "Otter",
  "Falcon",
  "Panda",
  "Tiger",
  "Fox",
  "Badger",
  "Koala",
  "Lynx",
  "Heron",
  "Wolf",
  "Gecko",
  "Moose",
  "Raven",
  "Bison",
  "Shark",
  "Yak",
] as const;

const pick = <T>(list: readonly T[], random: () => number): T =>
  list[Math.floor(random() * list.length)]!;

export function randomName(random: () => number = Math.random): string {
  const digits = String(Math.floor(random() * 100)).padStart(2, "0");
  return `${pick(ADJECTIVES, random)}${pick(ANIMALS, random)}${digits}`;
}

export const randomAvatar = (random: () => number = Math.random): Avatar =>
  pick(AVATARS, random);
