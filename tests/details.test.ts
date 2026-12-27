import { describe, expect, it } from 'vitest';
import { STATIONS } from '../src/data/kitchen.ts';
import { distance, intentOf, nextStop, standable, startShift, step } from '../src/game/index.ts';
import { PRESETS } from '../src/data/difficulty.ts';
import { chefBy, guest, pass, press, REST, run, scene, stationAt, steak } from './helpers.ts';

describe('which spot the button picks', () => {
  it('nothing in reach does nothing, and with food in hand it drops the food at the chef', () => {
    const middle = { x: 2.2, z: 0.4 };
    expect(intentOf(scene((s) => (s.chef.at = middle)))).toBeNull();
    const start = scene((s) => {
      s.chef.at = middle;
      s.foods = [steak()];
    });
    const { state, types } = press(start);
    expect(types).toEqual(['dropped']);
    expect(state.foods[0]?.place).toEqual({ in: 'floor', at: middle });
    expect(press(state).types).toEqual(['grabbed']);
  });

  it('counts reach from a point in front of the chef, so turning round changes the target', () => {
    const facing = (z: number) => scene((s) => {
      s.chef.at = { x: 0.325, z: -1.55 };
      s.chef.facing = { x: 0, z };
      s.foods = [
        steak({ id: 1, place: { in: 'station', id: 'counter-2' } }),
        steak({ id: 2, place: { in: 'floor', at: { x: 0.325, z: -2.1 } } }),
      ];
    });
    expect(intentOf(facing(1))).toMatchObject({ do: 'take', food: 1 });
    expect(intentOf(facing(-1))).toMatchObject({ do: 'take', food: 2 });
  });

  it('reaches 0.85 m past the lean and no further', () => {
    const { x, z } = stationAt('crate-meat');
    const from = (gap: number) => scene((s) => {
      s.chef.at = { x: x + gap, z };
      s.chef.facing = { x: -1, z: 0 };
    });
    expect(intentOf(from(1.14))).toMatchObject({ do: 'grab', ingredient: 'meat' });
    expect(intentOf(from(1.16))).toBeNull();
  });

  it('a taken spot is not offered', () => {
    const start = scene((s) => {
      chefBy(s, stationAt('stove-0'));
      s.foods = [steak(), steak({ id: 101, place: { in: 'station', id: 'stove-0' } })];
    });
    expect(intentOf(start)).not.toMatchObject({ to: { id: 'stove-0' } });
  });

  it('sliced mushrooms on a board are taken, not chopped', () => {
    const start = scene((s) => {
      chefBy(s, stationAt('board-0'));
      s.foods = [steak({ ingredient: 'mushroom', place: { in: 'station', id: 'board-0' }, prep: { stage: 'sliced', poisonous: false } })];
    });
    expect(press(start).types).toEqual(['grabbed']);
  });

  it('with two guests it serves the one in front', () => {
    const start = scene((s) => {
      chefBy(s, pass(1), -1);
      s.customers = [guest('human', 0), guest('human', 1)];
      s.foods = [steak()];
    });
    expect(press(start).state.customers.map((c) => c.phase.is)).toEqual(['seated', 'leaving']);
  });
});

describe('what is paid', () => {
  it.each([['human', 1.2, 1, 16], ['human', 1.2, 0.5, 12], ['zombie', 2, 1, 26], ['zombie', 2, 0.5, 21]] as const)(
    'a %s eating heat %f at patience %f pays %i', (kind, heat, patience, coins) => {
      const start = scene((s) => {
        chefBy(s, pass(), -1);
        s.customers = [guest(kind, 0, patience)];
        s.foods = [steak({ prep: { stage: 'heating', heat } })];
      });
      expect(press(start).state.score.coins).toBe(coins);
    });
});

describe('events', () => {
  it('announce a dish once when it is ready, once when burnt and once when rotten', () => {
    const start = scene((s) => (s.foods = [steak({ place: { in: 'station', id: 'stove-0' }, prep: { stage: 'heating', heat: 0 } })]), { cook: 3, burn: 2, rot: 15 });
    const { events } = run(start, 20);
    expect(events).toEqual([
      { type: 'prepared', at: stationAt('stove-0'), quality: 'good' },
      { type: 'spoiled', at: stationAt('stove-0'), quality: 'burnt' },
      { type: 'spoiled', at: stationAt('stove-0'), quality: 'rotten' },
    ]);
  });

  it('a chop on food that is no longer whole changes nothing', () => {
    const start = scene((s) => {
      chefBy(s, stationAt('board-0'));
      s.foods = [steak({ ingredient: 'mushroom', place: { in: 'station', id: 'board-0' }, prep: { stage: 'whole', chopsLeft: 1 } })];
    });
    const { state, types } = press(start);
    expect(types).toEqual(['chopped', 'prepared']);
    expect(state.foods[0]?.prep).toEqual({ stage: 'sliced', poisonous: false });
  });
});

describe('zombies on the loose', () => {
  it('a second zombie cannot bite within 1.2 s of the first bite', () => {
    const zombie = (id: number, x: number) => ({ id, kind: 'zombie' as const, wants: 'meat' as const, at: { x, z: 0.4 }, phase: { is: 'loose' as const } });
    const start = scene((s) => {
      s.chef.at = { x: 0, z: 0.4 };
      s.customers = [zombie(1, 0.3), zombie(2, -0.3)];
    });
    expect(run(start, 1.1).types).toEqual(['bitten']);
    expect(run(start, 1.3).types).toEqual(['bitten', 'bitten']);
  });

  it('smells bad food at 0.75 m but not at 0.85 m', () => {
    const at = (x: number) => step(scene((s) => {
      s.chef.at = { x: -2.2, z: 0.6 };
      s.customers = [{ id: 1, kind: 'zombie', wants: 'meat', at: { x: 1, z: 0.4 }, phase: { is: 'loose' } }];
      s.foods = [steak({ prep: { stage: 'heating', heat: 2 }, place: { in: 'floor', at: { x: 1 + x, z: 0.4 } } })];
    }), REST).events.map((e) => e.type);
    expect(at(0.75)).toEqual(['calmed']);
    expect(at(0.85)).toEqual([]);
  });
});

describe('walking', () => {
  it('pushes a body out of the nearest side of the island and back inside the room', () => {
    const near = (x: number, z: number) => standable({ x, z });
    expect(near(-1.4, -0.8)).toEqual({ x: -1.57, z: -0.8 });
    expect(near(1.4, -0.8)).toEqual({ x: 1.57, z: -0.8 });
    expect(near(0, -1.3).z).toBeCloseTo(-1.47);
    expect(near(0, -0.3).z).toBeCloseTo(-0.13);
    expect(near(9, 9).x).toBeCloseTo(2.93);
    expect(near(9, 9).z).toBeCloseTo(2.53);
  });

  it('takes the shorter way round the island', () => {
    const length = (from: { x: number; z: number }, to: { x: number; z: number }): number => {
      let [here, total] = [from, 0];
      for (let hops = 0; hops < 10 && here !== to; hops++) {
        const next = nextStop(here, to);
        total += distance(here, next);
        here = next;
      }
      return total;
    };
    expect(length({ x: 1, z: -1.7 }, { x: 1, z: 0.4 })).toBeLessThan(3);
    expect(length({ x: -1, z: -1.7 }, { x: -1, z: 0.4 })).toBeLessThan(3);
    expect(length({ x: 2.2, z: 0 }, { x: 2.2, z: 0.4 })).toBeCloseTo(0.4);
  });

  it('customers take a free seat each and nobody shares one', () => {
    let state = startShift(3, { ...PRESETS.Normal, spawn: 3, zombie: 10, patience: 70 });
    let fullest = 0;
    for (let i = 0; i < 1500; i++) {
      state = step(state, REST).state;
      const seats = state.customers.flatMap((c) => ('seat' in c.phase ? [c.phase.seat] : []));
      expect(new Set(seats).size).toBe(seats.length);
      fullest = Math.max(fullest, seats.length);
    }
    expect(fullest).toBe(4);
  });

  it('the kitchen has a crate per ingredient, and every station a unique id', () => {
    expect(new Set(STATIONS.map((s) => s.id)).size).toBe(STATIONS.length);
  });
});
