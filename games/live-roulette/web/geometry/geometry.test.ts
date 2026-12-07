// The layout's geometry and the projective maps that lay it on the table.
import { describe, expect, it } from "vitest";
import { SPOTS } from "../../rules/wheel";
import { invert, project, rectToQuad } from "./homography";
import { makeLayout } from "./layout";

const layout = makeLayout({
  cellW: 60,
  cellH: 64,
  zeroW: 60,
  columnW: 60,
  boxH: 46,
});

const overlaps = (
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number }
): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe("live-roulette layout", () => {
  it("has a click area for every bet, inside the layout, none overlapping", () => {
    expect(layout.shapes).toHaveLength(SPOTS.length);
    for (const { hit } of layout.shapes) {
      expect(hit.x).toBeGreaterThanOrEqual(0);
      expect(hit.y).toBeGreaterThanOrEqual(0);
      expect(hit.x + hit.w).toBeLessThanOrEqual(layout.width);
      expect(hit.y + hit.h).toBeLessThanOrEqual(layout.height);
    }
    const shapes = layout.shapes;
    for (let i = 0; i < shapes.length; i++) {
      for (let j = i + 1; j < shapes.length; j++) {
        expect(
          overlaps(shapes[i]!.hit, shapes[j]!.hit),
          `${shapes[i]!.spot.id} and ${shapes[j]!.spot.id}`
        ).toBe(false);
      }
    }
  });

  it("puts each number in its printed cell: 3, 6 … 36 along the top", () => {
    expect(layout.cellOf(3)).toMatchObject({ x: 60, y: 0 });
    expect(layout.cellOf(1)).toMatchObject({ x: 60, y: 128 });
    expect(layout.cellOf(36)).toMatchObject({ x: 60 + 11 * 60, y: 0 });
    const split = layout.shapeById.get("split-17-20")!;
    // On the line between 17 and 20, in 17's row.
    expect(split.cx).toBe(60 + 6 * 60);
    expect(split.cy).toBe(layout.cellOf(17).y + 32);
  });

  it("starts single numbers in the Tab order, 0 to 36", () => {
    expect(layout.shapes.slice(0, 37).map((s) => s.spot.numbers[0])).toEqual(
      Array.from({ length: 37 }, (_, n) => n)
    );
  });
});

describe("homography", () => {
  it("maps a rectangle's corners onto a quad, and back", () => {
    const quad = [100, 50, 400, 70, 380, 300, 90, 260] as const;
    const m = rectToQuad({ x0: 0, y0: 0, x1: 12, y1: 3 }, quad);
    const corners = [
      [0, 0],
      [12, 0],
      [12, 3],
      [0, 3],
    ] as const;
    corners.forEach(([x, y], i) => {
      const p = project(m, x, y);
      expect(p.x).toBeCloseTo(quad[2 * i]!, 6);
      expect(p.y).toBeCloseTo(quad[2 * i + 1]!, 6);
    });
    const back = project(invert(m), 380, 300);
    expect(back.x).toBeCloseTo(12, 6);
    expect(back.y).toBeCloseTo(3, 6);
  });
});
