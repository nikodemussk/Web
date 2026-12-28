import { DOOR, SEATS, type Point } from '../data/kitchen.ts';
import { RULES, STEP } from '../data/rules.ts';
import { discard, isBad, menuOf, qualityOf } from './food.ts';
import { between, chance, pick } from './random.ts';
import { nightOf } from './night.ts';
import { planOf } from './plan.ts';
import { multiplierOf } from './score.ts';
import { distance, nearest } from './space.ts';
import type { Chef, Customer, Emit, Food, GameState, Human, Shift, Turning, Zombie } from './types.ts';

const stoolOf = (seat: number): Point => SEATS[seat]?.stool ?? DOOR;
type ReadCustomer = GameState['customers'][number];
type ReadFood = GameState['foods'][number];
type Refusal = 'raw' | 'wrong dish' | 'too fresh';

/** Where the chef can hand food to this customer, or null when the customer is not taking any. */
export function servingPoint({ phase }: ReadCustomer): Point | null {
  return phase.is === 'seated' ? (SEATS[phase.seat]?.pass ?? null) : null;
}

/** What a customer does with a dish. Humans do eat bad food. That is the problem. */
function reactionTo(customer: ReadCustomer, food: ReadFood): 'eats' | 'sickens' | Refusal {
  switch (customer.kind) {
    case 'zombie':
      return isBad(food) ? 'eats' : 'too fresh';
    case 'human':
      if (isBad(food)) return 'sickens';
      if (food.ingredient !== customer.wants) return 'wrong dish';
      return qualityOf(food) === 'raw' ? 'raw' : 'eats';
  }
}

/** Whether this customer would take this dish now and be glad. */
export const isHungryFor = (customer: ReadCustomer, food: ReadFood): boolean =>
  (customer.phase.is === 'seated' || customer.phase.is === 'loose') && reactionTo(customer, food) === 'eats';

interface Meal { readonly customer: Customer; readonly food: Food; readonly thrown: boolean }

/** Gives a dish to a customer. False when they refuse it. */
export function feed(shift: Shift, { customer, food, thrown }: Meal, emit: Emit): boolean {
  const { at } = customer;
  const reaction = reactionTo(customer, food);
  switch (reaction) {
    case 'eats':
      eat(shift, { customer, thrown }, emit);
      return true;
    case 'sickens':
      emit({ type: 'sickened', at });
      startTurning(customer);
      return true;
    default:
      emit({ type: 'refused', at, reason: reaction });
      return false;
  }
}

/** Seated customers pay more the sooner they eat. A streak multiplies it all. */
function eat({ score }: Shift, { customer, thrown }: Omit<Meal, 'food'>, emit: Emit): void {
  const { kind, phase, at } = customer;
  const { base, bonus } = RULES.pay[kind];
  const isSeated = phase.is === 'seated';
  const pay = (isSeated ? base + bonus * phase.patience : RULES.pay.loose) + (thrown ? RULES.pay.thrown : 0);
  const coins = Math.round(pay) * multiplierOf(score.streak);
  emit({ type: isSeated ? 'fed' : 'calmed', at, coins, thrown, streak: score.streak + 1 });
  customer.phase = { is: 'leaving', because: 'ate' };
}

function startTurning(customer: Customer): void {
  if (customer.kind !== 'human' || customer.phase.is !== 'seated') return;
  customer.phase = { is: 'turning', seat: customer.phase.seat, left: RULES.turning };
}

export function updateCustomers(shift: Shift, emit: Emit): void {
  shift.customers = shift.customers.flatMap((customer) => update(shift, customer, emit) ?? []);
}

/** The customer after this step, or null once they are out of the door. */
function update(shift: Shift, customer: Customer, emit: Emit): Customer | null {
  const { phase } = customer;
  switch (phase.is) {
    case 'arriving':
      if (walkTo(shift, customer, stoolOf(phase.seat))) customer.phase = { is: 'seated', seat: phase.seat, patience: 1 };
      return customer;
    case 'seated':
      phase.patience -= STEP / shift.settings[RULES.patience[customer.kind]];
      if (phase.patience <= 0) losePatience(customer, emit);
      return customer;
    case 'turning':
      phase.left -= STEP;
      return finishTurning(customer, phase, emit);
    case 'loose':
      if (customer.kind === 'zombie') hunt(shift, customer, emit);
      return customer;
    case 'leaving':
      return walkTo(shift, customer, DOOR) ? null : customer;
  }
}

/** Counts down the time a hit zombie stands still. */
function isDazed({ phase }: Zombie): boolean {
  if (phase.is !== 'loose') return false;
  phase.dazed = Math.max(0, phase.dazed - STEP);
  return phase.dazed > 0;
}

/** One step on foot. True on arrival. */
function walkTo(shift: Shift, customer: Customer, goal: Point): boolean {
  customer.at = planOf(shift).walk(customer.at, goal, RULES.walkSpeed * STEP);
  return customer.at === goal;
}

function losePatience(customer: Customer, emit: Emit): void {
  const { at } = customer;
  switch (customer.kind) {
    case 'human':
      customer.phase = { is: 'leaving', because: 'hungry' };
      return emit({ type: 'stormedOut', at });
    case 'zombie':
      customer.phase = { is: 'loose', dazed: 0 };
      return emit({ type: 'brokeLoose', at });
    default:
      customer satisfies never;
  }
}

function finishTurning(customer: Customer, { seat, left }: Turning, emit: Emit): Customer {
  if (left > 0) return customer;
  const { id, wants, at } = customer;
  emit({ type: 'turned', at });
  return { id, wants, at, kind: 'zombie', phase: { is: 'seated', seat, patience: 1 } };
}

/** A loose zombie runs to bad food on the floor nearby and eats it. Otherwise it goes for the nearest of chef and seated humans. */
function hunt(shift: Shift, zombie: Zombie, emit: Emit): void {
  if (isDazed(zombie)) return;
  const pace = shift.settings.zspeed * STEP;
  const bait = baitFor(shift, zombie);
  if (bait) {
    zombie.at = planOf(shift).walk(zombie.at, bait.at, pace);
    if (distance(zombie.at, bait.at) > RULES.eatRange) return;
    eat(shift, { customer: zombie, thrown: false }, emit);
    return discard(shift, bait.food);
  }
  const seated = shift.customers.filter((c) => c.kind === 'human').filter((c) => c.phase.is === 'seated');
  const prey = nearest<Human | Chef>(zombie.at, [shift.chef, ...seated]) ?? shift.chef;
  zombie.at = planOf(shift).walk(zombie.at, prey.at, pace);
  if (distance(zombie.at, prey.at) > RULES.biteRange) return;
  if ('kind' in prey) biteHuman(prey, zombie, emit);
  else biteChef(prey, zombie, emit);
}

function baitFor({ foods }: Shift, { at }: Zombie): { at: Point; food: Food } | undefined {
  const baits = foods.flatMap((food) => (food.place.in === 'floor' && isBad(food) ? [{ at: food.place.at, food }] : []));
  const closest = nearest(at, baits);
  return closest && distance(at, closest.at) < RULES.sniffRange ? closest : undefined;
}

/** The human turns. The zombie chews, then hunts on. */
function biteHuman(human: Human, zombie: Zombie, emit: Emit): void {
  startTurning(human);
  zombie.phase = { is: 'loose', dazed: RULES.chew };
  emit({ type: 'bitten', at: human.at, victim: 'human' });
}

/** The chef loses a life and the zombie leaves. */
function biteChef(chef: Chef, zombie: Zombie, emit: Emit): void {
  if (chef.safeFor > 0) return;
  chef.safeFor = RULES.biteGrace;
  zombie.phase = { is: 'leaving', because: 'bit' };
  emit({ type: 'bitten', at: chef.at, victim: 'chef' });
}

/** Seconds to the next customer: longer at the start of the shift, shorter at the end. */
function nextGap(shift: Shift): number {
  const { start, end, jitter } = RULES.spawnGap;
  const progress = Math.min(1, (shift.tick * STEP) / shift.settings.shift);
  return shift.settings.spawn * (start + (end - start) * progress + between(shift, -jitter, jitter));
}

export function spawnCustomers(shift: Shift, emit: Emit): void {
  shift.spawnIn -= STEP;
  if (shift.spawnIn > 0) return;
  const taken = shift.customers.map((c) => ('seat' in c.phase ? c.phase.seat : null));
  const seat = pick(shift, SEATS.slice(0, nightOf(shift.night).seats).filter((s) => !taken.includes(s.id)));
  const wants = pick(shift, menuOf(shift));
  if (!seat || !wants) return; // full house: the next one waits at the door
  shift.spawnIn = nextGap(shift);
  shift.customers.push({
    id: shift.nextId++,
    kind: chance(shift, shift.settings.zombie) ? 'zombie' : 'human',
    wants,
    at: DOOR,
    phase: { is: 'arriving', seat: seat.id },
  });
  emit({ type: 'arrived', at: DOOR });
}
