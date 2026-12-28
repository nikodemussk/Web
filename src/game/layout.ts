import { GRID, type Tile } from '../data/kitchen.ts';
import { INVENTORY, type ItemId } from '../data/items.ts';

/** One thing on the kitchen floor. */
export interface Placed extends Tile { readonly id: string; readonly item: ItemId }
export type Layout = readonly Placed[];
/** Where the player put things, by id. What is missing stands at its home. */
export type Spots = Readonly<Record<string, Tile>>;
export type Problem = 'outside' | 'counter' | 'blocked';

export const sameTile = (a: Tile, b: Tile): boolean => a.col === b.col && a.row === b.row;
const around = ({ col, row }: Tile): readonly Tile[] =>
  [{ col: col - 1, row }, { col: col + 1, row }, { col, row: row - 1 }, { col, row: row + 1 }];
export const isOnFloor = ({ col, row }: Tile): boolean => col >= 0 && col < GRID.cols && row >= 0 && row < GRID.rows;
const TILES: readonly Tile[] = Array.from({ length: GRID.cols * GRID.rows }, (_, i) =>
  ({ col: i % GRID.cols, row: Math.floor(i / GRID.cols) }));
const keyOf = ({ col, row }: Tile): number => row * GRID.cols + col;

/** Whether the chef can walk to every free tile, and stand next to everything. */
function isOpen(layout: Layout): boolean {
  const taken = new Set(layout.map(keyOf));
  const free = TILES.filter((tile) => !taken.has(keyOf(tile)));
  const seen = new Set<number>();
  const open = free.slice(0, 1);
  for (let tile = open.pop(); tile; tile = open.pop()) {
    if (seen.has(keyOf(tile))) continue;
    seen.add(keyOf(tile));
    open.push(...around(tile).filter((next) => isOnFloor(next) && !taken.has(keyOf(next))));
  }
  return seen.size === free.length && layout.every((placed) => around(placed).some((next) => seen.has(keyOf(next))));
}

export const without = (layout: Layout, id: string): Layout => layout.filter((placed) => placed.id !== id);

const isAllowed = (tile: Tile): boolean => isOnFloor(tile) && tile.row >= GRID.firstFreeRow;

/** Moves one thing. If something stands there already, the two swap places. */
export function moveItem(layout: Layout, id: string, to: Tile): { readonly layout: Layout } | { readonly problem: Problem } {
  const moved = layout.find((placed) => placed.id === id);
  if (!moved || !isOnFloor(to)) return { problem: 'outside' };
  if (!isAllowed(to)) return { problem: 'counter' };
  const next = layout.map((placed) => {
    if (placed.id === id) return { ...placed, col: to.col, row: to.row };
    return sameTile(placed, to) ? { ...placed, col: moved.col, row: moved.row } : placed;
  });
  return isOpen(next) ? { layout: next } : { problem: 'blocked' };
}

/** Everything owned after `won` nights, where the player left it. What does not fit goes to the first free tile. */
export function arrange(won: number, spots: Spots): Layout {
  const owned = INVENTORY.filter(({ after }) => after <= won);
  const wanted = place(owned.map(({ id, item, home }) => ({ id, item, ...(spots[id] ?? home) })));
  return wanted ?? owned.map(({ id, item, home }) => ({ id, item, ...home }));
}

/** Puts things down one by one, each where it is wished or else on the first tile that works. Null when the kitchen is full. */
function place(wishes: Layout): Layout | null {
  const done: Placed[] = [];
  for (const wish of wishes) {
    const works = (tile: Tile): boolean =>
      isAllowed(tile) && !done.some((other) => sameTile(other, tile)) && isOpen([...done, { ...wish, col: tile.col, row: tile.row }]);
    const tile = [wish, ...TILES].find(works);
    if (!tile) return null;
    done.push({ ...wish, col: tile.col, row: tile.row });
  }
  return done;
}

export const spotsOf = (layout: Layout): Spots =>
  Object.fromEntries(layout.map(({ id, col, row }) => [id, { col, row }]));
