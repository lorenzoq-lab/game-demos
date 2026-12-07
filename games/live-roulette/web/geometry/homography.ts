// Projective maps between a rectangle and a quad, e.g. a flat drawing and the
// same thing seen in perspective. Pure, so tests can run it. Ported from
// roulette-demo's lib/homography.ts.

/**
 * Maps (x, y) to ((a x + b y + c) / w, (d x + e y + f) / w), where
 * w = g x + h y + 1.
 */
export interface Homography {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
  g: number;
  h: number;
}

/** A quad's corners as x0, y0, x1, y1, x2, y2, x3, y3. */
export type QuadCoords = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

export interface Bounds {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/**
 * The map taking `rect` onto `quad`, whose corners are listed top-left,
 * top-right, bottom-right, bottom-left as x0, y0, x1, y1, ...
 */
export function rectToQuad(rect: Bounds, quad: QuadCoords): Homography {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = quad;
  // Unit square -> quad (Heckbert's projective mapping).
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const dy3 = y0 - y1 + y2 - y3;
  let g = 0;
  let k = 0;
  if (Math.abs(dx3) > 1e-9 || Math.abs(dy3) > 1e-9) {
    const den = dx1 * dy2 - dx2 * dy1;
    g = (dx3 * dy2 - dx2 * dy3) / den;
    k = (dx1 * dy3 - dx3 * dy1) / den;
  }
  const a = x1 - x0 + g * x1;
  const b = x3 - x0 + k * x3;
  const d = y1 - y0 + g * y1;
  const e = y3 - y0 + k * y3;

  // Rect -> unit square is s = (X - rx) / rw, t = (Y - ry) / rh. Substitute,
  // then divide through so the denominator's constant term is 1.
  const rw = rect.x1 - rect.x0;
  const rh = rect.y1 - rect.y0;
  const rx = rect.x0;
  const ry = rect.y0;
  const w0 = 1 - (g * rx) / rw - (k * ry) / rh;
  return {
    a: a / rw / w0,
    b: b / rh / w0,
    c: (x0 - (a * rx) / rw - (b * ry) / rh) / w0,
    d: d / rw / w0,
    e: e / rh / w0,
    f: (y0 - (d * rx) / rw - (e * ry) / rh) / w0,
    g: g / rw / w0,
    h: k / rh / w0,
  };
}

/** The map undoing `m`. */
export function invert(m: Homography): Homography {
  const { a, b, c, d, e, f, g, h } = m;
  // The adjugate, scaled so its bottom-right entry is 1.
  const k = a * e - b * d;
  return {
    a: (e - f * h) / k,
    b: (c * h - b) / k,
    c: (b * f - c * e) / k,
    d: (f * g - d) / k,
    e: (a - c * g) / k,
    f: (c * d - a * f) / k,
    g: (d * h - e * g) / k,
    h: (b * g - a * h) / k,
  };
}

export function project(m: Homography, x: number, y: number) {
  const w = m.g * x + m.h * y + 1;
  return { x: (m.a * x + m.b * y + m.c) / w, y: (m.d * x + m.e * y + m.f) / w };
}

/**
 * CSS transform applying `m` to an element (transform-origin 0 0), so a point
 * at (x, y) inside it lands at m(x, y) in its parent.
 */
export function toMatrix3d(m: Homography) {
  const values = [
    m.a,
    m.d,
    0,
    m.g,
    m.b,
    m.e,
    0,
    m.h,
    0,
    0,
    1,
    0,
    m.c,
    m.f,
    0,
    1,
  ];
  return `matrix3d(${values.map((n) => +n.toPrecision(10)).join(",")})`;
}
