import type { Object3D } from 'three';
import type { Point } from '../data/kitchen.ts';
import { RULES } from '../data/rules.ts';
import type { GameState } from '../game/index.ts';
import { createCrowd } from './crowd.ts';
import { createDish, type Dish } from './dish.ts';
import type { Models } from './models.ts';
import { angleTo, between, clamp, follow, mix, STRIDE, type Moment } from './motion.ts';
import { createPerson, sicken, type Person } from './person.ts';
import { poseOf } from './pose.ts';
import { disposeRig } from './rig.ts';
import { createCoat } from './surface.ts';

type Customer = GameState['customers'][number];

/** The way through the door in metres: straight on for the first part, then round the corner and out of sight. */
const WAY_OUT = { straight: 0.75, corner: 1.1 };
const BEHIND_DOOR = WAY_OUT.straight + WAY_OUT.corner;
const MEAL_SECONDS = 1.6;
const MOUTH = { y: 1.42, z: 0.24 };

interface Actor {
  readonly root: Object3D;
  readonly update: (customer: Customer, at: Point, state: GameState) => void;
  /** One frame on the way out. True once they are through the door. */
  readonly leave: () => boolean;
  readonly dispose: () => void;
}

/** 0 is healthy, 1 is a zombie. People turn while the rules say so and stay that way. */
function greenOf({ kind, phase }: Customer, bornZombie: boolean): number {
  if (bornZombie) return 0;
  if (kind === 'zombie') return 1;
  return phase.is === 'turning' ? clamp(1 - phase.left / RULES.turning) : 0;
}

const unrestOf = ({ phase }: Customer): number => (phase.is === 'seated' ? clamp(1 - phase.patience / 0.45) : 0);

/** The dish in the hands of someone who was just served. It gets smaller with every bite. */
function createMeal(dish: Dish, body: Object3D) {
  dish.root.position.set(0, MOUTH.y, MOUTH.z);
  dish.root.rotation.x = 0.5;
  body.add(dish.root);
  let left = MEAL_SECONDS;
  return (customer: Customer, now: Moment): void => {
    const eating = customer.phase.is === 'leaving' && customer.phase.because === 'ate';
    if (eating) left -= now.seconds;
    dish.root.visible = eating && left > 0;
    dish.root.scale.setScalar(Math.max(0.15, left / MEAL_SECONDS) * 0.8);
    const served = customer.kind === 'human' ? { heat: 1.2, rot: 0 } : { heat: 1.2, rot: 1 };
    dish.show({ id: 0, ingredient: customer.wants, place: { in: 'hand' }, prep: { stage: 'heating', heat: served.heat }, rot: served.rot });
  };
}

/** Turns and walks the body to where the rules have it. */
function createWalk(root: Object3D) {
  let phase = 0;
  let pace = 0;
  let last: Point | null = null;
  return (at: Point, faceTable: boolean, now: Moment) => {
    const step = last ? { x: at.x - last.x, z: at.z - last.z } : { x: 0, z: 0 };
    const length = Math.hypot(step.x, step.z);
    last = at;
    phase += Math.min(length, 0.3) * STRIDE;
    if (now.seconds > 0) pace = mix(pace, length / now.seconds > 0.2 ? 1 : 0, follow(10, now));
    const heading = faceTable || length < 1e-4 ? (faceTable ? 0 : root.rotation.y) : Math.atan2(step.x, step.z);
    root.rotation.y += angleTo(root.rotation.y, heading) * follow(9, now);
    root.position.set(at.x, 0, at.z);
    return { phase, pace };
  };
}

function createActor(models: Models, first: Customer, clock: () => Moment): Actor {
  const coat = createCoat('skin');
  const bornZombie = first.kind === 'zombie';
  const person: Person = createPerson(models, first, coat);
  const dish = createDish(models);
  const serve = createMeal(dish, person.root);
  const walk = createWalk(person.root);
  let behind = first.phase.is === 'arriving' ? BEHIND_DOOR : 0;
  let green = 0;
  let final = first;

  const show = (customer: Customer, at: Point, state: GameState | null): void => {
    const now = clock();
    const pose = state ? poseOf(state, customer) : 'walk';
    const seated = 'seat' in customer.phase && customer.phase.is !== 'arriving';
    const step = walk({ x: at.x + Math.max(0, behind - WAY_OUT.straight), z: at.z - Math.min(WAY_OUT.straight, behind) }, seated, now);
    person.animate({ pose, unrest: unrestOf(customer), ...step }, now);
    green = mix(green, greenOf(customer, bornZombie), follow(5, now));
    sicken(coat, green, pose === 'hunt' ? 1 : bornZombie || green > 0.6 ? 0.25 : 0);
    serve(customer, now);
    final = customer;
  };
  return {
    root: person.root,
    update(customer, at, state) {
      if (customer.phase.is === 'arriving') behind = Math.max(0, behind - clock().seconds * RULES.walkSpeed);
      show(customer, at, state);
    },
    leave() {
      behind += clock().seconds * RULES.walkSpeed;
      show(final, final.at, null);
      return behind >= BEHIND_DOOR;
    },
    dispose() {
      disposeRig(person);
      dish.dispose();
    },
  };
}

/** Everyone who came for dinner. */
export function createCustomers(models: Models, parent: Object3D) {
  let now: Moment = { time: 0, seconds: 0 };
  const crowd = createCrowd<Customer, Actor>(parent, (first) => createActor(models, first, () => now), (actor) => actor.leave());
  return {
    clear: crowd.clear,
    update({ prev, next, alpha }: { prev: GameState; next: GameState; alpha: number }, moment: Moment): void {
      now = moment;
      crowd.update(next.customers, (actor, customer) => {
        const before = prev.customers.find((c) => c.id === customer.id) ?? customer;
        actor.update(customer, between(before.at, customer.at, alpha), next);
      });
    },
  };
}
