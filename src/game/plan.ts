import { ITEMS, type ItemId, type Work } from '../data/items.ts';
import { COUNTER, GRID, tileCentre, type Point, type Rect } from '../data/kitchen.ts';
import type { Layout, Placed } from './layout.ts';
import { createFloor, type Floor } from './space.ts';

/** A place where food can lie or come from. */
export type Station = Work & { readonly id: string; readonly item: ItemId; readonly at: Point };
/** The kitchen as the rules need it: stations, what stands in the way, and how to walk around it. */
interface Plan extends Floor {
  readonly stations: readonly Station[];
  readonly furniture: readonly Rect[];
}

const HALF = GRID.cell / 2;

function areaOf(placed: Placed): Rect {
  const { x, z } = tileCentre(placed);
  return { x0: x - HALF, x1: x + HALF, z0: z - HALF, z1: z + HALF };
}

const TINY = 1e-6;
const same = (a: number, b: number): boolean => Math.abs(a - b) < TINY;
/** Neighbours in a row become one block, so there are fewer corners to walk around. */
function joinRows(rects: readonly Rect[]): Rect[] {
  const sorted = [...rects].sort((a, b) => (same(a.z0, b.z0) ? a.x0 - b.x0 : a.z0 - b.z0));
  const joined: Rect[] = [];
  for (const rect of sorted) {
    const last = joined.at(-1);
    if (last && same(last.z0, rect.z0) && same(last.x1, rect.x0)) joined[joined.length - 1] = { ...last, x1: rect.x1 };
    else joined.push(rect);
  }
  return joined;
}

function draw(layout: Layout): Plan {
  const furniture = [COUNTER, ...joinRows(layout.map(areaOf))];
  const stations = layout.map((placed): Station =>
    ({ ...ITEMS[placed.item].work, id: placed.id, item: placed.item, at: tileCentre(placed) }));
  return { stations, furniture, ...createFloor(furniture) };
}

const PLANS = new WeakMap<Layout, Plan>();

/** Drawn once for each layout, because working out all the ways takes a few milliseconds. */
export function planOf({ layout }: { readonly layout: Layout }): Plan {
  const known = PLANS.get(layout);
  if (known) return known;
  const plan = draw(layout);
  PLANS.set(layout, plan);
  return plan;
}
