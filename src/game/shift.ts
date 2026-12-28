import type { Settings } from '../data/difficulty.ts';
import { CHEF_START, tileCentre } from '../data/kitchen.ts';
import { RULES, STEP } from '../data/rules.ts';
import { moveChef, pressAction } from './chef.ts';
import { spawnCustomers, updateCustomers } from './customers.ts';
import { ageFoods } from './food.ts';
import { updateHorde } from './horde.ts';
import { bend, type Setup } from './night.ts';
import { planOf } from './plan.ts';
import { keepScore, resultOf } from './score.ts';
import { useSkill } from './skills.ts';
import { flyFoods } from './throw.ts';
import type { GameEvent, GameState, Input, Shift } from './types.ts';

export function startShift(seed: number, setup: Setup): GameState {
  const { night, layout, skills } = setup;
  const settings = bend(setup.settings, setup);
  const at = planOf(setup).standable(tileCentre(CHEF_START));
  return {
    settings, night, layout, skills,
    rest: { dash: 0, squeak: 0, steady: 0, tough: 0 },
    tick: 0,
    rng: seed | 0,
    nextId: 1,
    spawnIn: RULES.firstSpawn,
    horde: { wave: 0, waiting: 0, next: 0 },
    chef: { at, velocity: { x: 0, z: 0 }, facing: { x: 0, z: 1 }, pressing: false, safeFor: 0, leap: 0 },
    foods: [],
    customers: [],
    score: { coins: 0, reputation: RULES.reputation, lives: settings.lives, fed: 0, turned: 0, bites: 0, streak: 0, bestStreak: 0 },
    result: null,
  };
}

function writableCopy(state: GameState): Shift {
  const { settings, layout, skills, ...changing } = state;
  const { foods, customers, ...rest } = structuredClone(changing);
  return { ...rest, settings, layout, skills, foods: [...foods], customers: [...customers] };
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

  useSkill(shift, input.skill, emit);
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

/** One step in the closed kitchen: the chef only walks. He holds still better than in the rush of a shift. */
export function stroll(state: GameState, input: Input): GameState {
  const shift = writableCopy({ ...state, settings: { ...state.settings, wobble: 0 } });
  moveChef(shift, input);
  shift.chef.pressing = input.action;
  shift.tick++;
  return { ...shift, settings: state.settings };
}

/** Changes the difficulty in the middle of a shift. Lives already lost stay lost. */
export function retune(state: GameState, chosen: Settings): GameState {
  const settings = bend(chosen, state);
  const lives = Math.max(1, state.score.lives + settings.lives - state.settings.lives);
  return { ...state, settings, score: { ...state.score, lives } };
}
