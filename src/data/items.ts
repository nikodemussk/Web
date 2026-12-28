import type { IngredientId } from './ingredients.ts';
import type { Tile } from './kitchen.ts';

/** What a piece of equipment does with food. */
export type Work =
  | { readonly kind: 'crate'; readonly ingredient: IngredientId }
  /** `speed` multiplies how fast food cooks. Burning always takes the same time. */
  | { readonly kind: 'stove'; readonly speed: number }
  /** Chops one press is worth. */
  | { readonly kind: 'board'; readonly power: number }
  /** `rot` multiplies how fast food on it rots. */
  | { readonly kind: 'counter'; readonly rot: number }
  | { readonly kind: 'bin' };
interface Item { readonly label: string; readonly text: string; readonly work: Work }

const ROWS = {
  meatCrate: { label: 'Meat crate', text: 'Raw steak.', work: { kind: 'crate', ingredient: 'meat' } },
  fishCrate: { label: 'Fish crate', text: 'Raw fish. Guests start to order it.', work: { kind: 'crate', ingredient: 'fish' } },
  mushroomCrate: { label: 'Mushroom crate', text: 'Mushrooms. Some are poisonous.', work: { kind: 'crate', ingredient: 'mushroom' } },
  stove: { label: 'Stove', text: 'Cooks one dish, then burns it.', work: { kind: 'stove', speed: 1 } },
  turbo: { label: 'Turbo stove', text: 'Cooks twice as fast.', work: { kind: 'stove', speed: 2 } },
  board: { label: 'Chopping board', text: 'For mushrooms.', work: { kind: 'board', power: 1 } },
  block: { label: 'Butcher block', text: 'Chops twice as much with every cut.', work: { kind: 'board', power: 2 } },
  table: { label: 'Steel table', text: 'Holds one dish.', work: { kind: 'counter', rot: 1 } },
  cold: { label: 'Cold table', text: 'Food on it never rots.', work: { kind: 'counter', rot: 0 } },
  compost: { label: 'Compost box', text: 'Food rots in seconds. Ammunition for hordes.', work: { kind: 'counter', rot: 10 } },
  bin: { label: 'Bin', text: 'Gone is gone.', work: { kind: 'bin' } },
} satisfies Record<string, Item>;

export type ItemId = keyof typeof ROWS;
export const ITEMS: Readonly<Record<ItemId, Item>> = ROWS;

/** One thing in the kitchen. `home` is where it stands until the player moves it. */
interface Owned {
  readonly id: string;
  readonly item: ItemId;
  readonly home: Tile;
  /** Nights that must be won first. */
  readonly after: number;
}
const own = (after: number, id: string, [item, col, row]: readonly [ItemId, number, number]): Owned =>
  ({ id, item, home: { col, row }, after });

/** Everything the player can ever own, in the order it is unlocked. */
export const INVENTORY: readonly Owned[] = [
  own(0, 'crate-meat', ['meatCrate', 0, 2]),
  own(0, 'crate-mushroom', ['mushroomCrate', 0, 4]),
  own(0, 'stove-0', ['stove', 3, 3]),
  own(0, 'stove-1', ['stove', 4, 3]),
  own(0, 'board-0', ['board', 7, 3]),
  own(0, 'table-0', ['table', 8, 3]),
  own(0, 'table-1', ['table', 9, 3]),
  own(0, 'bin-0', ['bin', 12, 3]),
  own(1, 'crate-fish', ['fishCrate', 0, 3]),
  own(1, 'table-2', ['table', 10, 3]),
  own(3, 'stove-2', ['stove', 5, 3]),
  own(4, 'cold-0', ['cold', 8, 5]),
  own(6, 'turbo-0', ['turbo', 3, 5]),
  own(7, 'block-0', ['block', 7, 5]),
  own(8, 'compost-0', ['compost', 9, 5]),
  own(9, 'turbo-1', ['turbo', 4, 5]),
  own(9, 'cold-1', ['cold', 10, 5]),
];
