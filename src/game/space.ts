import { ROOM, type Point, type Rect } from '../data/kitchen.ts';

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

const FLOOR = grow(ROOM, -BODY);
const inRoom = ({ x, z }: Point): Point => ({ x: clamp(x, FLOOR.x0, FLOOR.x1), z: clamp(z, FLOOR.z0, FLOOR.z1) });

/** Part of the way from `from` to `to`, as a 0..1 range, that lies inside `band`. */
function overlap(from: number, to: number, band: readonly [number, number]): readonly [number, number] {
  const [min, max] = band;
  const way = to - from;
  if (Math.abs(way) < TINY) return from > min && from < max ? [0, 1] : [1, 0];
  const a = (min - from) / way;
  const b = (max - from) / way;
  return [Math.min(a, b), Math.max(a, b)];
}

/** Whether a body on the way from one point to the other stays out of a wall. Sliding along it is allowed. */
function passes(wall: Rect, from: Point, to: Point): boolean {
  const r = grow(wall, -SKIN);
  const [xIn, xOut] = overlap(from.x, to.x, [r.x0, r.x1]);
  const [zIn, zOut] = overlap(from.z, to.z, [r.z0, r.z1]);
  return Math.min(1, xOut, zOut) - Math.max(0, xIn, zIn) <= TINY;
}

/** The closest spot outside all walls. It lies on an edge of one wall or where two edges meet. */
function wayOut(walls: readonly Rect[], p: Point): Point {
  const xs = [p.x, ...walls.flatMap((r) => [r.x0, r.x1])].filter((x) => x >= FLOOR.x0 && x <= FLOOR.x1);
  const zs = [p.z, ...walls.flatMap((r) => [r.z0, r.z1])].filter((z) => z >= FLOOR.z0 && z <= FLOOR.z1);
  let best = { at: p, length: Infinity };
  for (const x of xs)
    for (const z of zs) {
      const length = distance(p, { x, z });
      if (length < best.length && !walls.some((r) => inside({ x, z }, grow(r, -TINY)))) best = { at: { x, z }, length };
    }
  return best.at;
}

type Ways = ReadonlyMap<Point, ReadonlyMap<Point, number>>;

/** Walking distance between every two corners. */
function measure(corners: readonly Point[], clear: (from: Point, to: Point) => boolean): Ways {
  const table = new Map(corners.map((a) => [a, new Map(corners.map((b) => [b, clear(a, b) ? distance(a, b) : Infinity]))]));
  for (const via of corners) {
    const onward = table.get(via);
    for (const row of table.values()) {
      const there = row.get(via) ?? Infinity;
      if (there === Infinity) continue;
      onward?.forEach((rest, b) => there + rest < (row.get(b) ?? Infinity) && row.set(b, there + rest));
    }
  }
  return table;
}

export interface Floor {
  /** The closest spot where a body can stand. */
  readonly standable: (p: Point) => Point;
  /** The next point to walk to on the shortest way round the furniture. */
  readonly nextStop: (from: Point, to: Point) => Point;
  /** One step of a walk, around the furniture. */
  readonly walk: (from: Point, to: Point, metres: number) => Point;
}

/** Everything about standing and walking between these blocks. */
export function createFloor(furniture: readonly Rect[]): Floor {
  const walls = furniture.map((r) => grow(r, BODY));
  const clear = (from: Point, to: Point): boolean => walls.every((wall) => passes(wall, from, to));
  const corners = walls.map((r) => grow(r, CORNER_GAP))
    .flatMap(({ x0, x1, z0, z1 }) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x0, z: z1 }, { x: x1, z: z1 }])
    .filter((p) => inside(p, FLOOR) && !walls.some((r) => inside(p, r)));
  const ways = measure(corners, clear);

  const standable = (p: Point): Point => {
    const at = inRoom(p);
    return walls.some((r) => inside(at, r)) ? wayOut(walls, at) : at;
  };
  const nextStop = (from: Point, to: Point): Point => {
    if (clear(from, to)) return to;
    const exits = corners.filter((c) => clear(c, to)).map((c) => ({ c, rest: distance(c, to) }));
    let best = { stop: to, length: Infinity };
    for (const stop of corners) {
      const first = distance(from, stop);
      if (first < ARRIVED || first >= best.length || !clear(from, stop)) continue;
      const row = ways.get(stop);
      const length = first + Math.min(...exits.map(({ c, rest }) => (row?.get(c) ?? Infinity) + rest));
      if (length < best.length) best = { stop, length };
    }
    return best.stop;
  };
  const walk = (from: Point, to: Point, metres: number): Point => {
    const stop = nextStop(from, to);
    const left = distance(from, stop);
    if (left <= metres) return stop;
    const k = metres / left;
    return standable({ x: from.x + (stop.x - from.x) * k, z: from.z + (stop.z - from.z) * k });
  };
  return { standable, nextStop, walk };
}
