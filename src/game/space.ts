import { FURNITURE, ROOM, type Point, type Rect } from '../data/kitchen.ts';

const BODY = 0.27;
const CORNER_GAP = 0.08;
const ARRIVED = 0.06;
/** Walls count this much thinner when looking along them. */
const SKIN = 0.005;
const TINY = 1e-9;

export const distance = (a: Point, b: Point): number => Math.sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2);

export function nearest<T extends { readonly at: Point }>(from: Point, items: readonly T[]): T | undefined {
  return items.reduce<T | undefined>(
    (best, item) => (best && distance(from, best.at) <= distance(from, item.at) ? best : item),
    undefined,
  );
}

const grow = (r: Rect, by: number): Rect => ({ x0: r.x0 - by, x1: r.x1 + by, z0: r.z0 - by, z1: r.z1 + by });
const inside = (p: Point, r: Rect): boolean => p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1;
const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));

const WALLS = FURNITURE.map((r) => grow(r, BODY));
const FLOOR = grow(ROOM, -BODY);

/** The closest spot where a body can stand. */
export function standable(p: Point): Point {
  let { x, z } = p;
  for (const r of WALLS) {
    if (!inside({ x, z }, r)) continue;
    const edgeX = x - r.x0 < r.x1 - x ? r.x0 : r.x1;
    const edgeZ = z - r.z0 < r.z1 - z ? r.z0 : r.z1;
    if (Math.abs(x - edgeX) < Math.abs(z - edgeZ)) x = edgeX;
    else z = edgeZ;
  }
  return { x: clamp(x, FLOOR.x0, FLOOR.x1), z: clamp(z, FLOOR.z0, FLOOR.z1) };
}

/** Part of the way from `from` to `to`, as a 0..1 range, that lies inside `band`. */
function overlap(from: number, to: number, band: readonly [number, number]): readonly [number, number] {
  const [min, max] = band;
  const way = to - from;
  if (Math.abs(way) < TINY) return from > min && from < max ? [0, 1] : [1, 0];
  const a = (min - from) / way;
  const b = (max - from) / way;
  return [Math.min(a, b), Math.max(a, b)];
}

/** Whether a body can walk straight from one point to the other. Sliding along a wall is allowed. */
function clear(from: Point, to: Point): boolean {
  return WALLS.every((wall) => {
    const r = grow(wall, -SKIN);
    const [xIn, xOut] = overlap(from.x, to.x, [r.x0, r.x1]);
    const [zIn, zOut] = overlap(from.z, to.z, [r.z0, r.z1]);
    return Math.min(1, xOut, zOut) - Math.max(0, xIn, zIn) <= TINY;
  });
}

const CORNERS: readonly Point[] = WALLS.map((r) => grow(r, CORNER_GAP))
  .flatMap(({ x0, x1, z0, z1 }) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x0, z: z1 }, { x: x1, z: z1 }])
  .filter((p) => inside(p, FLOOR) && !WALLS.some((r) => inside(p, r)));

/** Walking distance between every two corners, worked out once because the furniture never moves. */
const WALKS: ReadonlyMap<Point, ReadonlyMap<Point, number>> = (() => {
  const table = new Map(CORNERS.map((a) => [
    a, new Map(CORNERS.map((b) => [b, clear(a, b) ? distance(a, b) : Infinity])),
  ]));
  const known = (a: Point, b: Point): number => table.get(a)?.get(b) ?? Infinity;
  for (const via of CORNERS)
    for (const a of CORNERS)
      for (const b of CORNERS) table.get(a)?.set(b, Math.min(known(a, b), known(a, via) + known(via, b)));
  return table;
})();

/** The next point to walk to on the shortest way round the furniture. */
export function nextStop(from: Point, to: Point): Point {
  if (clear(from, to)) return to;
  const exits = CORNERS.filter((c) => clear(c, to));
  let best = { stop: to, length: Infinity };
  for (const stop of CORNERS) {
    if (distance(from, stop) < ARRIVED || !clear(from, stop)) continue;
    const rest = Math.min(...exits.map((exit) => (WALKS.get(stop)?.get(exit) ?? Infinity) + distance(exit, to)));
    const length = distance(from, stop) + rest;
    if (length < best.length) best = { stop, length };
  }
  return best.stop;
}

/** One step of a walk, around the furniture. */
export function walk(from: Point, to: Point, metres: number): Point {
  const stop = nextStop(from, to);
  const left = distance(from, stop);
  if (left <= metres) return stop;
  const k = metres / left;
  return standable({ x: from.x + (stop.x - from.x) * k, z: from.z + (stop.z - from.z) * k });
}
