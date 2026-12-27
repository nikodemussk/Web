import { INGREDIENT_IDS, type IngredientId } from './ingredients.ts';

/** Metres on the floor. +x is right, -z is towards the guests and the door. */
export interface Point { readonly x: number; readonly z: number }
export interface Rect { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number }
export type Station = { readonly id: string; readonly at: Point } & (
  | { readonly kind: 'crate'; readonly ingredient: IngredientId }
  | { readonly kind: 'stove' | 'board' | 'counter' | 'bin' }
);
interface Seat {
  readonly id: number;
  readonly stool: Point;
  /** Where the chef hands the dish over. */
  readonly pass: Point;
}

export const ROOM: Rect = { x0: -3.2, x1: 3.2, z0: -2.8, z1: 2.8 };
export const DOOR: Point = { x: 2.7, z: -2.5 };
export const CHEF_START: Point = { x: 0, z: 1.6 };

/** The player looks from +z, so guests and stoves are at the far side and face the player. */
export const FURNITURE: readonly Rect[] = [
  { x0: -3.2, x1: 2.2, z0: -1.85, z1: -1.3 }, // stoves on the left, then the serving counter
  { x0: -3.2, x1: -1.3, z0: -2.8, z1: -1.85 }, // chimney behind the stoves
  { x0: -3.2, x1: -2.6, z0: -0.45, z1: 2.8 }, // left wall: room for 4 crates
  { x0: -1.3, x1: 1.3, z0: 0.21, z1: 0.86 }, // island: boards and counters
  { x0: 2.6, x1: 3.2, z0: -0.45, z1: 2.8 }, // right wall: bin
];

const row = (kind: 'stove' | 'board' | 'counter' | 'bin', places: readonly Point[]): Station[] =>
  places.map((at, i) => ({ id: `${kind}-${i}`, kind, at }));

const STOVES_Z = -1.6;
const ISLAND_Z = 0.56;

export const STATIONS: readonly Station[] = [
  ...INGREDIENT_IDS.map((ingredient, i): Station => {
    return { id: `crate-${ingredient}`, kind: 'crate', ingredient, at: { x: -2.87, z: 0.17 + i * 0.7 } };
  }),
  ...row('stove', [-2.85, -2.22, -1.59].map((x) => ({ x, z: STOVES_Z }))),
  ...row('board', [-1.05, 1.05].map((x) => ({ x, z: ISLAND_Z }))),
  ...row('bin', [{ x: 2.87, z: 0.71 }]),
  ...row('counter', [-0.6, -0.2, 0.2, 0.6].map((x) => ({ x, z: ISLAND_Z }))),
];

export const SEATS: readonly Seat[] = [-0.8, 0.05, 0.9, 1.75].map((x, id) => {
  return { id, stool: { x, z: -2.3 }, pass: { x, z: -1.45 } };
});
