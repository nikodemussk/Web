import { PRESETS } from '../data/difficulty.ts';
import { INGREDIENT_IDS } from '../data/ingredients.ts';
import { DOOR } from '../data/kitchen.ts';
import { setUp, startShift, type GameState } from '../game/index.ts';

/** Later than the first tick of any real shift, so the view clears the stage when a shift begins. */
const REHEARSAL_TICK = 1e9;

/**
 * One of everybody and everything. Drawing it once while loading prepares every shape and shader,
 * so the game does not stutter when the first zombie walks in.
 */
export function crowdedKitchen(): GameState {
  const at = DOOR;
  const customers = [0, 1, 2].flatMap((id) => (['human', 'zombie'] as const).map((kind) => (
    { id: id + (kind === 'human' ? 0 : 3), kind, wants: 'meat', at, phase: { is: 'arriving', seat: 0 } } as const)));
  const foods = INGREDIENT_IDS.flatMap((ingredient, id) => [0, 1].map((heat) => (
    { id: id * 2 + heat, ingredient, place: { in: 'floor', at }, prep: { stage: 'heating', heat }, rot: 1 } as const)));
  return { ...startShift(0, setUp({ settings: PRESETS.Normal, night: 0, won: 0, spots: {} })), tick: REHEARSAL_TICK, customers, foods };
}
