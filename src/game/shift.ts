import type { Settings } from '../data/difficulty.ts';
import { CHEF_START } from '../data/kitchen.ts';
import { RULES, STEP } from '../data/rules.ts';
import { moveChef, pressAction } from './chef.ts';
import { spawnCustomers, updateCustomers } from './customers.ts';
import { ageFoods } from './food.ts';
import { updateHorde } from './horde.ts';
import { keepScore, resultOf } from './score.ts';
import { flyFoods } from './throw.ts';
import type { GameEvent, GameState, Input, Shift } from './types.ts';

export function startShift(seed: number, settings: Settings): GameState {
  return {
    settings,
    tick: 0,
    rng: seed | 0,
    nextId: 1,
    spawnIn: RULES.firstSpawn,
    horde: { wave: 0, waiting: 0, next: 0 },
    chef: { at: CHEF_START, velocity: { x: 0, z: 0 }, facing: { x: 0, z: 1 }, pressing: false, safeFor: 0 },
    foods: [],
    customers: [],
    score: { coins: 0, reputation: RULES.reputation, lives: settings.lives, fed: 0, turned: 0, bites: 0, streak: 0, bestStreak: 0 },
    result: null,
  };
}

function writableCopy(state: GameState): Shift {
  const { foods, customers, ...rest } = structuredClone(state);
  return { ...rest, foods: [...foods], customers: [...customers] };
}

export const secondsLeft = ({ settings, tick }: GameState): number => Math.max(0, settings.shift - tick * STEP);

/** One 1/60 s step. Leaves `state` untouched, so the caller can keep it to interpolate or replay. */
export function step(state: GameState, input: Input): { state: GameState; events: readonly GameEvent[] } {
  if (state.result) return { state, events: [] };
  const shift = writableCopy(state);
  const events: GameEvent[] = [];
  const emit = (event: GameEvent): void => {
    events.push(event);
    keepScore(shift.score, event);
  };

  moveChef(shift, input);
  pressAction(shift, input.action, emit);
  ageFoods(shift, emit);
  flyFoods(shift, emit);
  updateCustomers(shift, emit);
  updateHorde(shift, emit);
  spawnCustomers(shift, emit);

  shift.tick++;
  shift.result = resultOf(shift.score, secondsLeft(shift) === 0);
  if (shift.result) emit({ type: 'ended', at: shift.chef.at, result: shift.result });
  return { state: shift, events };
}

/** Changes the difficulty in the middle of a shift. Lives already lost stay lost. */
export function retune(state: GameState, settings: Settings): GameState {
  const lives = Math.max(1, state.score.lives + settings.lives - state.settings.lives);
  return { ...state, settings, score: { ...state.score, lives } };
}
