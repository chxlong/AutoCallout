/** All screen coordinates are in the same units, with y increasing downwards. */
export interface Point { x: number; y: number }
export interface Rect extends Point { width: number; height: number }

export interface Part<T> {
  owners: readonly string[];
  points: readonly T[];
  /** Use the given polygon order instead of computing a convex hull. */
  ring?: boolean;
}

export interface Label {
  id: string;
  /** Project this point before calling layoutCallouts. */
  anchor: Point;
  width: number;
  height: number;
  /** Search around the anchor, including over the shape. */
  allowInside?: boolean;
  /** Soft preference for the top-left corner relative to the anchor. */
  offset?: Point;
}

export interface Placement extends Rect {
  id: string;
  leader: { start: Point; end: Point };
}

interface LayoutBase<T> {
  width: number;
  height: number;
  parts: readonly Part<T>[];
  labels: readonly Label[];
  /** Exclude labels and leader lines. Labels leave an extra 3 px. */
  obstacles?: readonly Rect[];
  /** Exclude labels only. Leaders may cross a marker. */
  markers?: readonly Rect[];
  padding?: number;
}

/** Only 2D points can use the built-in identity projection. */
export type LayoutOptions<T = Point> = LayoutBase<T> & (
  [T] extends [Point]
    ? { project?: (point: T) => Point }
    : { project: (point: T) => Point }
);

/** Returns placements in input order, or null if the bounded search fails. */
export function layoutCallouts<T = Point>(options: LayoutOptions<T>): Placement[] | null;
