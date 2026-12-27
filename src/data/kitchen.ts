import { INGREDIENT_IDS, type IngredientId } from './ingredients.ts';

/** Metres on the floor. +x is right, +z is towards the door. */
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
export const DOOR: Point = { x: 2.8, z: 2.5 };
export const CHEF_START: Point = { x: 0, z: 0.4 };

export const FURNITURE: readonly Rect[] = [
  { x0: -3.2, x1: 3.2, z0: -2.8, z1: -2.2 }, // back wall: stoves, boards, bin
  { x0: -3.2, x1: -2.6, z0: -2.2, z1: 0.4 }, // left wall: room for 4 crates
  { x0: -1.3, x1: 1.3, z0: -1.2, z1: -0.4 }, // island
  { x0: -2.2, x1: 2.2, z0: 1, z1: 1.5 }, // serving counter
];

const row = (kind: 'stove' | 'board' | 'counter' | 'bin', z: number, xs: readonly number[]): Station[] =>
  xs.map((x, i) => ({ id: `${kind}-${i}`, kind, at: { x, z } }));

export const STATIONS: readonly Station[] = [
  ...INGREDIENT_IDS.map((ingredient, i): Station => {
    return { id: `crate-${ingredient}`, kind: 'crate', ingredient, at: { x: -2.75, z: -1.8 + i * 0.6 } };
  }),
  ...row('stove', -2.35, [-1.8, -1, -0.2]),
  ...row('board', -2.35, [0.8, 1.6]),
  ...row('bin', -2.35, [2.5]),
  ...row('counter', -0.75, [-0.975, -0.325, 0.325, 0.975]),
];

export const SEATS: readonly Seat[] = [-1.65, -0.55, 0.55, 1.65].map((x, id) => {
  return { id, stool: { x, z: 1.95 }, pass: { x, z: 1.1 } };
});
