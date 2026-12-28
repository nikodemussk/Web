import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/data/difficulty.ts';
import { intentOf, multiplierOf } from '../src/game/index.ts';
import { guest, press, run, scene, stationAt, steak } from './helpers.ts';

type Edit = NonNullable<Parameters<typeof scene>[0]>;
type State = Parameters<Edit>[0];
const RAW = { stage: 'heating', heat: 0 } as const;
const GOOD = { stage: 'heating', heat: 1.2 } as const;
const BURNT = { stage: 'heating', heat: 2 } as const;
const HERE = { x: 0, z: -0.75 };
const loose = (x: number, id = 1) => ({ id, kind: 'zombie' as const, wants: 'meat' as const, at: { x, z: HERE.z }, phase: { is: 'loose' as const, dazed: 0 } });

/** The chef stands in the aisle behind the counter with food in hand, facing `to`. */
const aimAt = (to: { x: number; z: number }, prep: typeof RAW | typeof GOOD | typeof BURNT, edit: Edit = () => {}) => scene((s) => {
  const length = Math.hypot(to.x - HERE.x, to.z - HERE.z);
  s.chef.at = { ...HERE };
  s.chef.facing = { x: (to.x - HERE.x) / length, z: (to.z - HERE.z) / length };
  s.foods = [steak({ prep })];
  edit(s);
});
/** Presses the button and waits for the food to come down. */
const throwIt = (state: ReturnType<typeof scene>) => {
  const thrown = press(state);
  const flown = run(thrown.state, 0.8);
  return { ...flown, types: [...thrown.types, ...flown.types] };
};

describe('throwing', () => {
  it('lands raw steak on the free stove the chef faces, and it starts to cook', () => {
    const { state, types } = throwIt(aimAt(stationAt('stove-1'), RAW));
    expect(types).toEqual(['thrown', 'placed']);
    expect(state.foods[0]).toMatchObject({ place: { in: 'station', id: 'stove-1' } });
    expect(run(state, 1).state.foods[0]?.prep).not.toEqual(state.foods[0]?.prep);
  });

  it('feeds a guest across the room for 5 extra coins', () => {
    const seat = guest('human', 1);
    const { state, events } = throwIt(aimAt(seat.at, GOOD, (s) => (s.customers = [seat])));
    expect(events).toContainEqual(expect.objectContaining({ type: 'fed', thrown: true, coins: 21 }));
    expect(state.foods).toEqual([]);
  });

  it('a dish a guest refuses falls where the chef can fetch it', () => {
    const seat = { ...guest('human', 1), wants: 'fish' as const };
    const { state } = throwIt(aimAt(seat.at, GOOD, (s) => {
      s.customers = [seat];
      s.chef.at = { x: 0, z: -0.3 };
    }));
    const [food] = state.foods;
    expect(food?.place.in === 'floor' && food.place.at.z).toBeGreaterThan(-1.8);
  });

  it('good food stuns a loose zombie for 2.2 s, bad food sends it home', () => {
    const at = (prep: typeof GOOD | typeof BURNT) => throwIt(aimAt({ x: 2, z: HERE.z }, prep, (s) => (s.customers = [loose(2)])));
    const stunned = at(GOOD);
    expect(stunned.types).toEqual(['thrown', 'staggered', 'landed']);
    const spot = stunned.state.customers[0]?.at;
    expect(run(stunned.state, 1.2).state.customers[0]?.at).toEqual(spot);
    expect(run(stunned.state, 1.8).state.customers[0]?.at).not.toEqual(spot);
    expect(at(BURNT).types).toEqual(['thrown', 'calmed']);
  });

  it('with bad food and a loose zombie ahead, throwing beats putting the food down', () => {
    const near = (prep: typeof GOOD | typeof BURNT) => intentOf(scene((s: State) => {
      s.chef.at = { x: 1, z: 1.35 };
      s.chef.facing = { x: 1, z: 0 };
      s.foods = [steak({ prep })];
      s.customers = [{ ...loose(2), at: { x: 2.6, z: 1.35 } }];
    }));
    expect(near(BURNT)).toMatchObject({ do: 'throw', customer: 1 });
    expect(near(GOOD)).toMatchObject({ do: 'put' });
  });

  it('nobody can pick up food in the air', () => {
    const { state } = press(aimAt({ x: 2, z: HERE.z }, GOOD));
    expect(intentOf(state)).toBeNull();
  });
});

describe('hordes', () => {
  it.each([[1, 4], [2, 7], [0, 0]])('of size %i bring %i zombies a shift, each with 6 seconds of warning', (horde, zombies) => {
    const start = scene((s) => (s.score.lives = 99), { horde, shift: 90 });
    const { types } = run(start, 89);
    expect(types.filter((t) => t === 'burstIn')).toHaveLength(zombies);
    expect(types.filter((t) => t === 'hordeNear')).toHaveLength(horde ? 3 : 0);
    const early = run(start, 90 * 0.25 + 5.9);
    expect(early.types.filter((t) => t === 'burstIn')).toEqual([]);
  });
});

describe('the streak', () => {
  it('multiplies coins by one more every 3 meals, up to 5', () => {
    expect([0, 2, 3, 6, 11, 12, 40].map(multiplierOf)).toEqual([1, 1, 2, 3, 4, 5, 5]);
    const seat = guest('human', 1);
    const { events, state } = throwIt(aimAt(seat.at, GOOD, (s) => {
      s.customers = [seat];
      s.score.streak = 3;
    }));
    expect(events).toContainEqual(expect.objectContaining({ coins: 42, streak: 4 }));
    expect(state.score).toMatchObject({ coins: 42, streak: 4, bestStreak: 4 });
  });

  it.each([
    ['a guest who leaves hungry', (s: State) => (s.customers = [guest('human', 0, 0.0001)])],
    ['a bite', (s: State) => (s.customers = [{ ...loose(0.2) }])],
  ])('ends with %s, but the best one is kept', (_, edit) => {
    const { state } = run(scene((s) => {
      s.chef.at = { ...HERE };
      Object.assign(s.score, { streak: 7, bestStreak: 7 });
      edit(s);
    }), 0.5);
    expect(state.score).toMatchObject({ streak: 0, bestStreak: 7 });
  });
});

it('every preset has a horde', () => {
  expect(Object.values(PRESETS).map((p) => p.horde).every((size) => size > 0)).toBe(true);
});
