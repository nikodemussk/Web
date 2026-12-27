import { INGREDIENT_IDS } from '../data/ingredients.ts';
import { DOOR, SEATS, type Point } from '../data/kitchen.ts';
import { RULES, STEP } from '../data/rules.ts';
import { discard, isBad, qualityOf } from './food.ts';
import { between, chance, pick } from './random.ts';
import { distance, nearest, walk } from './space.ts';
import type { Chef, Customer, Emit, Food, GameState, Human, Shift, Turning, Zombie } from './types.ts';

const stoolOf = (seat: number): Point => SEATS[seat]?.stool ?? DOOR;
type Refusal = 'raw' | 'wrong dish' | 'too fresh';

/** Where the chef can hand food to this customer, or null when the customer is not taking any. */
export function servingPoint({ phase, at }: GameState['customers'][number]): Point | null {
  if (phase.is === 'loose') return at;
  return phase.is === 'seated' ? (SEATS[phase.seat]?.pass ?? null) : null;
}

/** What a customer does with a dish. Humans do eat bad food. That is the problem. */
function reactionTo(customer: Customer, food: Food): 'eats' | 'sickens' | Refusal {
  switch (customer.kind) {
    case 'zombie':
      return isBad(food) ? 'eats' : 'too fresh';
    case 'human':
      if (isBad(food)) return 'sickens';
      if (food.ingredient !== customer.wants) return 'wrong dish';
      return qualityOf(food) === 'raw' ? 'raw' : 'eats';
  }
}

/** Hands a dish to a customer. False when they refuse it. */
export function feed(customer: Customer, food: Food, emit: Emit): boolean {
  const { at } = customer;
  const reaction = reactionTo(customer, food);
  switch (reaction) {
    case 'eats':
      eat(customer, emit);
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

/** Seated customers pay more the sooner they eat. A loose zombie only calms down. */
function eat(customer: Customer, emit: Emit): void {
  const { kind, phase, at } = customer;
  const { base, bonus } = RULES.pay[kind];
  if (phase.is === 'seated') emit({ type: 'fed', at, coins: Math.round(base + bonus * phase.patience) });
  else emit({ type: 'calmed', at });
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
      if (walkTo(customer, stoolOf(phase.seat))) customer.phase = { is: 'seated', seat: phase.seat, patience: 1 };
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
      return walkTo(customer, DOOR) ? null : customer;
  }
}

/** One step on foot. True on arrival. */
function walkTo(customer: Customer, goal: Point): boolean {
  customer.at = walk(customer.at, goal, RULES.walkSpeed * STEP);
  return customer.at === goal;
}

function losePatience(customer: Customer, emit: Emit): void {
  const { at } = customer;
  switch (customer.kind) {
    case 'human':
      customer.phase = { is: 'leaving', because: 'hungry' };
      return emit({ type: 'stormedOut', at });
    case 'zombie':
      customer.phase = { is: 'loose' };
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

/** A loose zombie eats bad food on the floor nearby. Otherwise it goes for the nearest of chef and seated humans. */
function hunt(shift: Shift, zombie: Zombie, emit: Emit): void {
  const bait = shift.foods.find(
    (f) => f.place.in === 'floor' && isBad(f) && distance(f.place.at, zombie.at) < RULES.sniffRange,
  );
  if (bait) {
    eat(zombie, emit);
    return discard(shift, bait);
  }
  const seated = shift.customers.filter((c) => c.kind === 'human').filter((c) => c.phase.is === 'seated');
  const prey = nearest<Human | Chef>(zombie.at, [shift.chef, ...seated]) ?? shift.chef;
  zombie.at = walk(zombie.at, prey.at, shift.settings.zspeed * STEP);
  if (distance(zombie.at, prey.at) > RULES.biteRange) return;
  if ('kind' in prey) biteHuman(prey, emit);
  else biteChef(prey, zombie, emit);
}

/** The human turns and the zombie hunts on. */
function biteHuman(human: Human, emit: Emit): void {
  startTurning(human);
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
  const seat = pick(shift, SEATS.filter((s) => !taken.includes(s.id)));
  const wants = pick(shift, INGREDIENT_IDS);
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
