// The dealer clip manifest (asset key dealer/manifest.json), as the panel
// reads it: every dealer clip, what it is for, when she speaks and where her
// hands are, and where the table is in the footage. roulette-demo's clip tools
// write it (its scripts/dealer and the dealer-clips skill); this is the part
// of its schema the game uses. Types only.
//
// Coordinates are pixels of the processed clips with (0, 0) at the frame's
// top-left corner. Times are seconds from the start of the processed clip.

export const DEALER_MANIFEST_VERSION = 1;

export type Point = [x: number, y: number];
/** Corners in order: top-left, top-right, bottom-right, bottom-left. */
export type Quad = [Point, Point, Point, Point];
/** Time span [start, end) in seconds. */
export type Span = [start: number, end: number];

export interface DealerManifest {
  version: typeof DEALER_MANIFEST_VERSION;
  /** What every processed clip looks like. */
  frame: { width: number; height: number; fps: number };
  /** The table as every processed clip shows it. */
  playingArea: PlayingArea;
  /** The dealer's voice in every clip is set to this loudness. */
  audio: { loudnessLufs: number };
  /** What each role is for. */
  roles: Record<string, string>;
  clips: DealerClip[];
}

export type DealerFormat = "webm" | "mp4";

export interface PlayingArea {
  /** The betting layout printed on the felt. */
  layout: {
    /** The 1–36 number grid, 12 columns of 3 (the 3 row is at the top). */
    grid: Quad;
    /** Sizes in cells, for drawing a layout with the same proportions. */
    cells: {
      /** The "2 to 1" boxes' width. */
      column: number;
      /** The dozens row's height. */
      dozens: number;
      /** The even-money row's height. */
      evenMoney: number;
      /** From the grid's left edge to the zero box's point. */
      zero: number;
    };
  };
  /**
   * Felt the game may paint over to hide the printed layout: covers it with
   * a margin, and stays clear of her hands, the chips and the card shoe.
   */
  felt: Point[];
  /** The felt's own colours over `felt`'s bounding box, the print filled in. */
  feltColors?: FeltColors;
}

export interface FeltColors {
  /** [x0, y0, x1, y1] in frame pixels. */
  box: [number, number, number, number];
  cols: number;
  rows: number;
  /** `cols` × `rows` colours, row by row from the top left, as #rrggbb. */
  colors: string[];
}

export interface DealerClip {
  /** The source file's name without extension; outputs use it too. */
  id: string;
  /** A key of `roles`. */
  role: string;
  timeline: {
    /** When the dealer speaks. */
    speech: Span[];
    /** When her hands or arms are over the layout. */
    layoutCovered: Span[];
    /** Named moments, e.g. ballRelease. */
    events: Record<string, number>;
  };
  /** Absent until the clip is processed. */
  outputs?: {
    files: Partial<Record<DealerFormat, { key: string; type: string }>>;
  };
}
