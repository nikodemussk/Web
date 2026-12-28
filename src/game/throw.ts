import { COUNTER, type Point } from '../data/kitchen.ts';
import { RULES, STEP } from '../data/rules.ts';
import { feed, isHungryFor } from './customers.ts';
import { accepts, discard, foodPosition, isBad } from './food.ts';
import { planOf, type Station } from './plan.ts';
import { distance } from './space.ts';
import type { Customer, Emit, Flight, Food, GameState, Intent, Shift } from './types.ts';

type ReadFood = GameState['foods'][number];
type Throw = Extract<Intent, { do: 'throw' }>;
interface Target { readonly at: Point; readonly customer: number | null }

const { throwing } = RULES;
const SAME_SPOT = 0.01;

/** How well the chef faces a point: 1 is dead ahead, 0 is to the side. */
function aim({ at, facing }: GameState['chef'], to: Point): number {
  return ((to.x - at.x) * facing.x + (to.z - at.z) * facing.z) / Math.max(SAME_SPOT, distance(at, to));
}

/** Free stoves and boards that can work on this food. */
const toolsFor = (state: GameState, food: ReadFood): readonly Station[] =>
  planOf(state).stations.filter((s) => (s.kind === 'stove' || s.kind === 'board') && accepts(state, s, food));

/** Who or what the food is meant for, best first: guests who want it and free tools, then any loose zombie to knock back. */
function targets(state: GameState, food: ReadFood): readonly (readonly Target[])[] {
  const guests = state.customers.filter((c) => isHungryFor(c, food));
  const loose = state.customers.filter((c) => c.phase.is === 'loose');
  const asTarget = ({ id, at }: GameState['customers'][number]): Target => ({ at, customer: id });
  return [[...guests.map(asTarget), ...toolsFor(state, food).map(({ at }): Target => ({ at, customer: null }))], loose.map(asTarget)];
}

/** What throwing would do right now. It helps the aim, so facing roughly the right way is enough. */
export function throwFrom(state: GameState, held: ReadFood): Throw {
  const { chef } = state;
  for (const group of targets(state, held)) {
    const [best] = group
      .filter(({ at }) => distance(chef.at, at) <= throwing.range && aim(chef, at) >= throwing.aim)
      .sort((a, b) => aim(chef, b.at) - aim(chef, a.at));
    if (best) return { do: 'throw', food: held.id, ...best };
  }
  const ahead = { x: chef.at.x + chef.facing.x * throwing.toss, z: chef.at.z + chef.facing.z * throwing.toss };
  return { do: 'throw', food: held.id, at: planOf(state).standable(ahead), customer: null };
}

/** Bad food in hand and a loose zombie ahead: nothing else the button could do matters more. */
export function isSelfDefence(state: GameState, held: ReadFood, { customer }: Throw): boolean {
  return isBad(held) && state.customers.some((c) => c.id === customer && c.phase.is === 'loose');
}

export function throwFood({ chef }: Shift, food: Food, to: Point): void {
  food.place = { in: 'air', from: chef.at, to, flown: 0 };
}

export function flyFoods(shift: Shift, emit: Emit): void {
  for (const food of [...shift.foods]) if (food.place.in === 'air') fly(shift, { food, flight: food.place }, emit);
}

function fly(shift: Shift, { food, flight }: { food: Food; flight: Flight }, emit: Emit): void {
  food.place = { ...flight, flown: flight.flown + throwing.speed * STEP };
  const at = foodPosition(shift, food);
  const hit = shift.customers.find((c) => (c.phase.is === 'seated' || c.phase.is === 'loose') && distance(c.at, at) < throwing.hit);
  if (hit) return strike(shift, { food, customer: hit }, emit);
  if (food.place.flown >= distance(flight.from, flight.to)) land(shift, { food, at: flight.to }, emit);
}

/** Any food in the face stops a loose zombie for a moment. Bad food makes it happy. */
function strike(shift: Shift, { food, customer }: { food: Food; customer: Customer }, emit: Emit): void {
  if (customer.phase.is === 'loose' && !isBad(food)) {
    customer.phase = { is: 'loose', dazed: RULES.dazed };
    emit({ type: 'staggered', at: customer.at });
  } else if (feed(shift, { customer, food, thrown: true }, emit)) return discard(shift, food);
  land(shift, { food, at: customer.at }, emit);
}

/** Onto the stove or board it was meant for, or else on the nearest bit of floor the chef can reach. */
function land(shift: Shift, { food, at }: { food: Food; at: Point }, emit: Emit): void {
  const tool = toolsFor(shift, food).find((s) => distance(s.at, at) < SAME_SPOT);
  food.place = tool ? { in: 'station', id: tool.id } : { in: 'floor', at: planOf(shift).standable({ x: at.x, z: Math.max(at.z, COUNTER.z1) }) };
  emit({ type: tool ? 'placed' : 'landed', at });
}
