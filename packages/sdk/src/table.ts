/**
 * What table games share about their tables, naming none of them: the real size of cards and chips, a table's solid
 * parts, the card shoe, and a dealer's station (where the dealer stands and the points their hands work at). Table
 * coordinates: players towards +z, the dealer towards -z, y up, metres, the same as pipeline/props/build_kit.py,
 * which builds the tables.
 *
 * The animation pipeline (pipeline/dealers) aims every hand contact of every dealer clip at a station's points, and the
 * scene puts cards, chips and other objects on the same points, so a card is released exactly where the table then
 * draws it.
 */

/** A playing card of the wider standard size, 2.5 x 3.5 in (pipeline/props/README.md). */
export const CARD_SIZE = { width: 0.0635, length: 0.0889 } as const;
/** Casino chip: 39 mm across, 3.3 mm thick (Nevada: 0.130 in). */
export const CHIP_SIZE = { diameter: 0.039, thickness: 0.0033 } as const;

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

/** A length rounded to the millimetre, as station points are given. */
export const roundMm = (v: number): number => Math.round(v * 1000) / 1000;
/** A point with each coordinate rounded to the millimetre. */
export const pointMm = (x: number, y: number, z: number): Point3 => ({
  x: roundMm(x),
  y: roundMm(y),
  z: roundMm(z),
});

/**
 * A solid part of a table, for keeping the dealer's hands out of it: a box or a disc (or ring, with rMin) in plan,
 * solid from the floor up to `top`. A box may be turned by `yaw` about its middle (as the shoes are); a disc with
 * `minZ` is cut off there, on the side facing the dealer.
 */
export type Surface =
  | { box: [number, number, number, number]; yaw?: number; top: number }
  | {
      disc: [number, number, number];
      rMin?: number;
      minZ?: number;
      top: number;
    };

/** The highest solid surface under (x, z), and the edge facing the dealer it can be left by; null off the table. */
export function surfaceAt(
  surfaces: Surface[],
  x: number,
  z: number
): { top: number; edgeZ: number } | null {
  let best: { top: number; edgeZ: number } | null = null;
  for (const s of surfaces) {
    let inside = false;
    let edgeZ = -Infinity;
    if ("box" in s) {
      const [x0, z0, x1, z1] = s.box;
      // In the box's own frame (turned by yaw about its middle).
      const cx = (x0 + x1) / 2;
      const cz = (z0 + z1) / 2;
      const c = Math.cos(s.yaw ?? 0);
      const sn = Math.sin(s.yaw ?? 0);
      const lx = cx + (x - cx) * c - (z - cz) * sn;
      const lz = cz + (x - cx) * sn + (z - cz) * c;
      inside = lx >= x0 && lx <= x1 && lz >= z0 && lz <= z1;
      edgeZ = z0 - Math.abs(sn) * (x1 - x0) * 0.5;
    } else {
      const [cx, cz, r] = s.disc;
      const rr = Math.hypot(x - cx, z - cz);
      inside = rr <= r && rr >= (s.rMin ?? 0) && z >= (s.minZ ?? -Infinity);
      edgeZ = s.minZ ?? cz - r;
    }
    if (inside && (!best || s.top > best.top)) best = { top: s.top, edgeZ };
  }
  return best;
}

export interface DealerStation {
  /** Where the dealer's hips stand; they face +z (the players). */
  stand: { x: number; z: number };
  /** Named hand targets. A hand's grip point (between thumb and fingers) goes exactly here. */
  anchors: Record<string, Point3>;
  /** The table's solid parts near the dealer, from build_kit.py. */
  surfaces: Surface[];
}

/**
 * build_kit.py card_shoe: a body 0.36 x 0.17 m centred at (x, z), its low mouth at the +z end, turned by yaw
 * (negative turns the mouth towards -x, the middle of the table, so the dealer's left hand reaches it from the side).
 */
export interface Shoe {
  x: number;
  z: number;
  yaw: number;
}
const SHOE_L = 0.36;
const SHOE_W = 0.17;

/** Fingertips on the exposed end of the next card, just out of the mouth of a shoe standing on felt at `felt`. */
export function shoeMouth(shoe: Shoe, felt: number): Point3 {
  const d = SHOE_L / 2 + 0.02;
  return pointMm(
    shoe.x + Math.sin(shoe.yaw) * d,
    felt + 0.006,
    shoe.z + Math.cos(shoe.yaw) * d
  );
}

/** The shoe's body as a solid part of a table whose felt is at `felt`. */
export function shoeSurface(shoe: Shoe, felt: number): Surface {
  return {
    box: [
      shoe.x - SHOE_W / 2,
      shoe.z - SHOE_L / 2,
      shoe.x + SHOE_W / 2,
      shoe.z + SHOE_L / 2,
    ],
    yaw: shoe.yaw,
    top: felt + 0.14,
  };
}
