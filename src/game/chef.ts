import type { Point } from '../data/kitchen.ts';
import { RULES, STEP } from '../data/rules.ts';
import { feed, servingPoint } from './customers.ts';
import { accepts, chop, discard, foodPosition, stationOf, takeFromCrate } from './food.ts';
import { planOf } from './plan.ts';
import { distance, nearest } from './space.ts';
import { SKILL_POWER } from '../data/skills.ts';
import { isSelfDefence, throwFood, throwFrom } from './throw.ts';
import type { Emit, GameState, Input, Intent, Shift } from './types.ts';

type Food = GameState['foods'][number];
const FULL_WOBBLE = 100;

export function moveChef(shift: Shift, input: Input): void {
  const { chef, settings } = shift;
  const { steady, wobbly } = RULES.lag;
  const lag = steady + (wobbly - steady) * (settings.wobble / FULL_WOBBLE);
  const follow = STEP / (STEP + lag);
  const pull = distance(input, { x: 0, z: 0 });
  const speed = RULES.chefSpeed / Math.max(1, pull);
  const leaping = chef.leap > 0;
  const vx = leaping ? chef.facing.x * SKILL_POWER.dashSpeed : chef.velocity.x + (input.x * speed - chef.velocity.x) * follow;
  const vz = leaping ? chef.facing.z * SKILL_POWER.dashSpeed : chef.velocity.z + (input.z * speed - chef.velocity.z) * follow;
  const from = chef.at;
  chef.at = planOf(shift).standable({ x: from.x + vx * STEP, z: from.z + vz * STEP });
  chef.velocity = { x: (chef.at.x - from.x) / STEP, z: (chef.at.z - from.z) / STEP };
  if (pull > 0) chef.facing = { x: input.x / pull, z: input.z / pull };
  chef.leap = Math.max(0, chef.leap - STEP);
  chef.safeFor = Math.max(0, chef.safeFor - STEP);
}

function withFood(state: GameState, held: Food): Intent[] {
  const food = held.id;
  const guests = state.customers.flatMap((c): Intent[] => {
    const at = servingPoint(c);
    return at ? [{ do: 'serve', at, food, customer: c.id }] : [];
  });
  const spots = planOf(state).stations.filter((s) => accepts(state, s, held)).map((s): Intent =>
    s.kind === 'bin' ? { do: 'bin', at: s.at, food } : { do: 'put', at: s.at, food, to: { in: 'station', id: s.id } });
  return [...guests, ...spots];
}

function emptyHanded(state: GameState): Intent[] {
  const crates = planOf(state).stations.flatMap((s): Intent[] =>
    s.kind === 'crate' ? [{ do: 'grab', at: s.at, ingredient: s.ingredient }] : []);
  const foods = state.foods.filter((f) => f.place.in !== 'air').map((f): Intent => {
    const at = foodPosition(state, f);
    const choppable = f.prep.stage === 'whole' && stationOf(state, f)?.kind === 'board';
    return choppable ? { do: 'chop', at, food: f.id } : { do: 'take', at, food: f.id, to: { in: 'hand' } };
  });
  return [...crates, ...foods];
}

/** What pressing the button would do. The rules, the on-screen hint and the bot all ask this one function. */
export function intentOf(state: GameState): Intent | null {
  const { at, facing } = state.chef;
  const front: Point = { x: at.x + facing.x * RULES.lean, z: at.z + facing.z * RULES.lean };
  const held = state.foods.find((f) => f.place.in === 'hand');
  const toss = held ? throwFrom(state, held) : null;
  if (held && toss && isSelfDefence(state, held, toss)) return toss;
  const best = nearest(front, held ? withFood(state, held) : emptyHanded(state));
  return best && distance(front, best.at) <= RULES.reach ? best : toss;
}

export function pressAction(shift: Shift, down: boolean, emit: Emit): void {
  const pressed = down && !shift.chef.pressing;
  shift.chef.pressing = down;
  const intent = pressed ? intentOf(shift) : null;
  if (intent) perform(shift, intent, emit);
}

const MOVED = { take: 'grabbed', put: 'placed' } as const;

function perform(shift: Shift, intent: Intent, emit: Emit): void {
  const { at } = intent;
  if (intent.do === 'grab') {
    takeFromCrate(shift, intent.ingredient);
    return emit({ type: 'grabbed', at });
  }
  const food = shift.foods.find((f) => f.id === intent.food);
  if (!food) return;
  if (intent.do === 'chop') return chop(shift, food, emit);
  if (intent.do === 'serve') {
    const customer = shift.customers.find((c) => c.id === intent.customer);
    if (customer && feed(shift, { customer, food, thrown: false }, emit)) discard(shift, food);
  } else if (intent.do === 'throw') {
    throwFood(shift, food, at);
    emit({ type: 'thrown', at: shift.chef.at });
  } else if (intent.do === 'bin') {
    discard(shift, food);
    emit({ type: 'binned', at });
  } else {
    food.place = intent.to;
    emit({ type: MOVED[intent.do], at });
  }
}
