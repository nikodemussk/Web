import type { Settings } from '../data/difficulty.ts';
import type { IngredientId } from '../data/ingredients.ts';
import type { Point } from '../data/kitchen.ts';
import type { SkillId } from '../data/skills.ts';
import type { Layout } from './layout.ts';

export type Quality = 'raw' | 'good' | 'burnt' | 'rotten' | 'poisonous';
export type Result = 'survived' | 'eaten' | 'closed';

/** What the player does in one step. `x` and `z` are -1..1, `action` is true while the button is down. */
export interface Input { readonly x: number; readonly z: number; readonly action: boolean; readonly skill: SkillId | null }

/** Where a dish is. It is always in exactly one place. */
type Place =
  | { readonly in: 'hand' }
  | { readonly in: 'station'; readonly id: string }
  | { readonly in: 'floor'; readonly at: Point }
  | Flight;
/** Thrown food. `flown` is in metres. */
export interface Flight { readonly in: 'air'; readonly from: Point; readonly to: Point; readonly flown: number }

/** Heat runs 0..1 while cooking and 1..2 while burning. Poison does not exist until the last chop reveals it. */
export type Prep =
  | { stage: 'heating'; heat: number }
  | { stage: 'whole'; chopsLeft: number }
  | { stage: 'sliced'; poisonous: boolean };

export interface Food {
  readonly id: number;
  readonly ingredient: IngredientId;
  place: Place;
  prep: Prep;
  /** 0 is fresh, 1 is rotten. */
  rot: number;
}

export interface Chef {
  at: Point;
  velocity: Point;
  /** Unit vector: where the rat last pulled. */
  facing: Point;
  /** True while the action button is down, so one press gives one action. */
  pressing: boolean;
  /** Seconds left in which no zombie can bite. */
  safeFor: number;
  /** Seconds left of a leap. */
  leap: number;
}

type Arriving = { is: 'arriving'; seat: number };
/** Patience runs from 1 to 0. */
type Seated = { is: 'seated'; seat: number; patience: number };
export type Turning = { is: 'turning'; seat: number; left: number };
/** Seconds left in which a hit keeps it from moving. */
type Loose = { is: 'loose'; dazed: number };
type Leaving = { is: 'leaving'; because: 'ate' | 'hungry' | 'bit' };

type Person = { readonly id: number; readonly wants: IngredientId; at: Point };
export type Human = Person & { readonly kind: 'human'; phase: Arriving | Seated | Turning | Leaving };
export type Zombie = Person & { readonly kind: 'zombie'; phase: Arriving | Seated | Loose | Leaving };
export type Customer = Human | Zombie;

export type Score = Record<'coins' | 'reputation' | 'lives' | 'fed' | 'turned' | 'bites' | 'streak' | 'bestStreak', number>;

/** `wave` hordes have come. `waiting` zombies are still outside, the next one for `next` seconds. */
interface Horde { wave: number; waiting: number; next: number }

/** The whole shift as plain data. Only the rules in this folder see the writable form. */
export interface Shift {
  /** Already bent by the night and the skills. */
  settings: Settings;
  night: number;
  readonly layout: Layout;
  readonly skills: readonly SkillId[];
  /** Seconds until each skill can be used again. */
  rest: Record<SkillId, number>;
  tick: number;
  rng: number;
  nextId: number;
  /** Seconds until the next customer. */
  spawnIn: number;
  horde: Horde;
  chef: Chef;
  foods: Food[];
  customers: Customer[];
  score: Score;
  result: Result | null;
}

type DeepReadonly<T> = T extends object ? { readonly [K in keyof T]: DeepReadonly<T[K]> } : T;
/** What everyone outside this folder sees. */
export type GameState = DeepReadonly<Shift>;

export type GameEvent = { readonly at: Point } & (
  | { readonly type: 'grabbed' | 'placed' | 'thrown' | 'landed' | 'binned' | 'chopped' | 'lifted' | 'setDown' }
  | { readonly type: 'prepared' | 'spoiled'; readonly quality: Quality }
  | { readonly type: 'arrived' | 'sickened' | 'turned' | 'stormedOut' | 'brokeLoose' | 'staggered' | 'hordeNear' | 'burstIn' | 'leapt' | 'squeaked' }
  | { readonly type: 'fed' | 'calmed'; readonly coins: number; readonly streak: number; readonly thrown: boolean }
  | { readonly type: 'refused'; readonly reason: 'raw' | 'wrong dish' | 'too fresh' }
  | { readonly type: 'bitten'; readonly victim: 'chef' | 'human' }
  | { readonly type: 'ended'; readonly result: Result }
);
export type Emit = (event: GameEvent) => void;

/** What the action button would do right now, and where. */
export type Intent = { readonly at: Point } & (
  | { readonly do: 'grab'; readonly ingredient: IngredientId }
  | { readonly do: 'take' | 'put'; readonly food: number; readonly to: Place }
  | { readonly do: 'throw'; readonly food: number; readonly customer: number | null }
  | { readonly do: 'chop'; readonly food: number }
  | { readonly do: 'bin'; readonly food: number }
  | { readonly do: 'serve'; readonly food: number; readonly customer: number }
);
