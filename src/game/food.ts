import type { Settings } from '../data/difficulty.ts';
import { INGREDIENTS, type IngredientId } from '../data/ingredients.ts';
import type { Point } from '../data/kitchen.ts';
import { RULES, STEP } from '../data/rules.ts';
import { planOf, type Station } from './plan.ts';
import { between, chance } from './random.ts';
import { distance } from './space.ts';
import type { Emit, Flight, Food, GameState, Prep, Quality, Shift } from './types.ts';

type ReadFood = GameState['foods'][number];

export function qualityOf(food: ReadFood): Quality {
  if (food.rot >= 1) return 'rotten';
  switch (food.prep.stage) {
    case 'whole': return 'raw';
    case 'sliced': return food.prep.poisonous ? 'poisonous' : 'good';
    case 'heating': return food.prep.heat < 1 ? 'raw' : food.prep.heat < 2 ? 'good' : 'burnt';
  }
}

/** Food that makes humans sick and zombies happy. */
export function isBad(food: ReadFood): boolean {
  const quality = qualityOf(food);
  return quality !== 'raw' && quality !== 'good';
}

export function stationOf(state: GameState, { place }: ReadFood): Station | undefined {
  return place.in === 'station' ? planOf(state).stations.find((s) => s.id === place.id) : undefined;
}

/** What guests can order: everything there is a crate for. */
export const menuOf = (state: GameState): readonly IngredientId[] =>
  planOf(state).stations.flatMap((s) => (s.kind === 'crate' ? [s.ingredient] : []));

export function foodPosition(state: GameState, food: ReadFood): Point {
  const { place } = food;
  if (place.in === 'floor') return place.at;
  return place.in === 'air' ? along(place) : (stationOf(state, food)?.at ?? state.chef.at);
}

function along({ from, to, flown }: Flight): Point {
  const share = Math.min(1, flown / Math.max(flown, distance(from, to)));
  return { x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share };
}

/** Whether this food can be put down here now. */
export function accepts(state: GameState, station: Station, food: ReadFood): boolean {
  if (station.kind === 'bin') return true;
  if (state.foods.some((f) => f.place.in === 'station' && f.place.id === station.id)) return false;
  switch (station.kind) {
    case 'crate': return false;
    case 'stove': return food.prep.stage === 'heating';
    case 'board': return food.prep.stage === 'whole';
    case 'counter': return true;
  }
}

export function takeFromCrate(shift: Shift, ingredient: IngredientId): void {
  const { prep } = INGREDIENTS[ingredient];
  const { min, max } = RULES.staleRot;
  const start: Prep = prep.by === 'heat' ? { stage: 'heating', heat: 0 } : { stage: 'whole', chopsLeft: prep.chops };
  shift.foods.push({
    id: shift.nextId++,
    ingredient,
    place: { in: 'hand' },
    prep: start,
    rot: chance(shift, shift.settings.rotten) ? between(shift, min, max) : 0,
  });
}

export function chop(shift: Shift, food: Food, emit: Emit): void {
  const board = stationOf(shift, food);
  if (food.prep.stage !== 'whole' || board?.kind !== 'board') return;
  const { at } = board;
  emit({ type: 'chopped', at });
  food.prep.chopsLeft -= board.power;
  if (food.prep.chopsLeft > 0) return;
  const { prep } = INGREDIENTS[food.ingredient];
  const risky = prep.by === 'knife' && prep.mayBePoisonous;
  food.prep = { stage: 'sliced', poisonous: risky && chance(shift, shift.settings.poison) };
  emit({ type: 'prepared', at, quality: qualityOf(food) });
}

export function discard(shift: Shift, food: Food): void {
  shift.foods = shift.foods.filter((f) => f !== food);
}

/** All food rots. Food on a stove also cooks, then burns. */
export function ageFoods(shift: Shift, emit: Emit): void {
  for (const food of shift.foods) {
    const before = qualityOf(food);
    const station = stationOf(shift, food);
    const pace = station?.kind === 'counter' ? station.rot : 1;
    food.rot = Math.min(1, food.rot + (pace * STEP) / shift.settings.rot);
    if (station?.kind === 'stove') heatUp(food, { cook: shift.settings.cook / station.speed, burn: shift.settings.burn });
    const quality = qualityOf(food);
    if (quality === before) continue;
    emit({ type: quality === 'good' ? 'prepared' : 'spoiled', at: foodPosition(shift, food), quality });
  }
}

function heatUp({ prep }: Food, { cook, burn }: Pick<Settings, 'cook' | 'burn'>): void {
  if (prep.stage === 'heating') prep.heat = Math.min(2, prep.heat + STEP / (prep.heat < 1 ? cook : burn));
}
