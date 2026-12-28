/** Metres on the floor. +x is right, -z is towards the guests and the door. */
export interface Point { readonly x: number; readonly z: number }
export interface Rect { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number }
/** A square of the kitchen floor. Column 0 is at the left wall, row 0 runs along the serving counter. */
export interface Tile { readonly col: number; readonly row: number }

export const ROOM: Rect = { x0: -4.55, x1: 4.55, z0: -3.3, z1: 3.1 };
export const DOOR: Point = { x: 3.95, z: -3 };
/** The serving counter. It does not move. The gap on its right leads to the door. */
export const COUNTER: Rect = { x0: -4.55, x1: 3.2, z0: -2.35, z1: -1.8 };

/** The part of the floor where the player may put things. Row 0 stays free, so every guest can be served. */
export const GRID = { cell: 0.7, cols: 13, rows: 7, firstFreeRow: 1 } as const;
export const CHEF_START: Tile = { col: 6, row: 4 };

export const tileCentre = ({ col, row }: Tile): Point =>
  ({ x: ROOM.x0 + (col + 0.5) * GRID.cell, z: COUNTER.z1 + (row + 0.5) * GRID.cell });
export const tileAt = ({ x, z }: Point): Tile =>
  ({ col: Math.floor((x - ROOM.x0) / GRID.cell), row: Math.floor((z - COUNTER.z1) / GRID.cell) });

interface Seat {
  readonly id: number;
  readonly stool: Point;
  /** Where the chef hands the dish over. */
  readonly pass: Point;
}
export const SEATS: readonly Seat[] = [-3.8, -2.6, -1.4, -0.2, 1, 2.2].map((x, id) => {
  return { id, stool: { x, z: -2.8 }, pass: { x, z: -1.95 } };
});
