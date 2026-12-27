import type { Shift } from './types.ts';

/** The fixed numbers of the mulberry32 generator. */
const STRIDE = 0x6d2b79f5;
const MIX = 61;
const SHIFT_A = 15;
const SHIFT_B = 7;
const SHIFT_C = 14;
const RANGE = 2 ** 32;
const PERCENT = 100;

/** Next number in 0..1. The generator lives in the shift, so a copied shift replays the same way. */
function random(shift: Shift): number {
  shift.rng = (shift.rng + STRIDE) | 0;
  let t = Math.imul(shift.rng ^ (shift.rng >>> SHIFT_A), 1 | shift.rng);
  t = (t + Math.imul(t ^ (t >>> SHIFT_B), MIX | t)) ^ t;
  return ((t ^ (t >>> SHIFT_C)) >>> 0) / RANGE;
}

export const between = (shift: Shift, min: number, max: number): number => min + random(shift) * (max - min);
export const chance = (shift: Shift, percent: number): boolean => random(shift) * PERCENT < percent;

export function pick<T>(shift: Shift, items: readonly T[]): T | undefined {
  return items[Math.floor(random(shift) * items.length)];
}
