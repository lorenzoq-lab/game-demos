// The stakes the bet bar and the challenge form offer (rock-paper-scissors):
// a table's own limits, no limit bounded by the player's chips, and the
// AI tables' chips spread across them.
import { describe, expect, it } from "vitest";
import type { RockPaperScissorsView } from "../rules/view";
import { aiChips } from "./BetBar";
import { offeredLimits } from "./stakes";

const limits = (
  min: number,
  max: number | null,
  step: number
): RockPaperScissorsView["limits"] => ({
  challengeMin: min,
  challengeMax: max,
  challengeStep: step,
  heartsMin: 3,
  heartsMax: 5,
  heartsDefault: 3,
  wagerMin: min,
  wagerMax: max,
  wagerStep: step,
});

describe("the stakes offered", () => {
  it("are the table's, where it has a limit", () => {
    const offered = offeredLimits(limits(500, 1_500, 100), 99_999);
    expect([offered.wagerMax, offered.challengeMax]).toEqual([1_500, 1_500]);
  });

  it("go up to the player's chips, in steps, where it has none", () => {
    const offered = offeredLimits(limits(6_000, null, 500), 10_250);
    expect([offered.wagerMax, offered.challengeMax]).toEqual([10_000, 10_000]);
    expect(offeredLimits(limits(6_000, null, 500), 4_000).wagerMax).toBe(6_000);
    expect(offeredLimits(limits(6_000, null, 500), null).wagerMax).toBe(11_000);
  });
});

describe("the AI tables' chips", () => {
  const chips = (
    min: number,
    max: number | null,
    step: number,
    balance = 10_000
  ) => aiChips(offeredLimits(limits(min, max, step), balance));

  it("spread from the least to the most, in the table's steps", () => {
    expect(chips(100, 400, 100)).toEqual([100, 200, 300, 400]);
    expect(chips(500, 1_500, 100)).toEqual([500, 800, 1_000, 1_300, 1_500]);
    expect(chips(3_000, 6_000, 500)).toEqual([
      3_000, 4_000, 4_500, 5_500, 6_000,
    ]);
    expect(chips(6_000, null, 500)).toEqual([
      6_000, 7_000, 8_000, 9_000, 10_000,
    ]);
  });
});
