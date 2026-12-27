import { idsOf } from './ids.ts';

/** One row per ingredient. A new row is a new recipe: its crate, orders, look and rules all follow from it. */
interface Ingredient {
  readonly label: string;
  readonly color: number;
  readonly prep:
    | { readonly by: 'heat' }
    | { readonly by: 'knife'; readonly chops: number; readonly mayBePoisonous: boolean };
}

const ROWS = {
  meat: { label: 'Steak', color: 0xd2484d, prep: { by: 'heat' } },
  fish: { label: 'Fish', color: 0x7ea6c4, prep: { by: 'heat' } },
  mushroom: { label: 'Mushroom salad', color: 0xd96c4a, prep: { by: 'knife', chops: 4, mayBePoisonous: true } },
} satisfies Record<string, Ingredient>;

export type IngredientId = keyof typeof ROWS;
export const INGREDIENTS: Readonly<Record<IngredientId, Ingredient>> = ROWS;
export const INGREDIENT_IDS = idsOf(ROWS);
