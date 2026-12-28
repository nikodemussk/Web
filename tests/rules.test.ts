import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/data/difficulty.ts';
import { DOOR, } from '../src/data/kitchen.ts';
import { intentOf, qualityOf, retune, step, type GameState } from '../src/game/index.ts';
import { FURNITURE, REST, STATIONS, chefBy, guest, nextStop, pass, press, run, scene, shiftOf, standable, stationAt, steak } from './helpers.ts';

const food = (s: GameState) => {
  const [first] = s.foods;
  if (!first) throw new Error('no food');
  return first;
};
const burnt = { stage: 'heating', heat: 2 } as const;
const raw = { stage: 'heating', heat: 0 } as const;

/** The chef hands `dish` to a seated guest. */
const serve = (kind: 'human' | 'zombie', dish: Parameters<typeof steak>[0]) =>
  press(scene((s) => {
    chefBy(s, pass());
    s.customers = [guest(kind)];
    s.foods = [steak(dish)];
  }));

describe('food', () => {
  it('goes raw, good, burnt on the stove at the set times', () => {
    const start = scene((s) => (s.foods = [steak({ place: { in: 'station', id: 'stove-0' }, prep: raw })]), { cook: 5, burn: 3 });
    expect(qualityOf(food(run(start, 4.9).state))).toBe('raw');
    expect(qualityOf(food(run(start, 5.1).state))).toBe('good');
    expect(qualityOf(food(run(start, 7.9).state))).toBe('good');
    expect(qualityOf(food(run(start, 8.1).state))).toBe('burnt');
  });

  it('does not cook on a counter, but rots there', () => {
    const start = scene((s) => (s.foods = [steak({ place: { in: 'station', id: 'table-0' }, prep: raw })]), { rot: 20 });
    expect(qualityOf(food(run(start, 19.9).state))).toBe('raw');
    expect(qualityOf(food(run(start, 20.1).state))).toBe('rotten');
  });

  it.each([[0, 'good'], [100, 'poisonous']] as const)('mushrooms at %i%% poison are %s after exactly 4 chops', (poison, quality) => {
    let state = scene((s) => {
      chefBy(s, stationAt('board-0'));
      s.foods = [steak({ ingredient: 'mushroom', prep: { stage: 'whole', chopsLeft: 4 } })];
    }, { poison });
    state = press(state).state; // onto the board
    for (let i = 0; i < 3; i++) state = press(state).state;
    expect(qualityOf(food(state))).toBe('raw');
    expect(qualityOf(food(press(state).state))).toBe(quality);
  });

  it.each([[0, 'raw'], [100, 'rotten']] as const)('a crate with %i%% rotten stock gives food that is %s after 9 s', (rotten, quality) => {
    const start = scene((s) => {
      s.chef.at = { x: -3.6, z: -0.05 };
      s.chef.facing = { x: -1, z: 0 };
    }, { rotten });
    const grabbed = press(start);
    expect(grabbed.types).toEqual(['grabbed']);
    expect(qualityOf(food(grabbed.state))).toBe('raw');
    expect(qualityOf(food(run(grabbed.state, 9).state))).toBe(quality);
  });
});

describe('the action button', () => {
  it('acts once per press, not once per step', () => {
    const start = scene((s) => {
      chefBy(s, stationAt('board-0'));
      s.foods = [steak({ ingredient: 'mushroom', place: { in: 'station', id: 'board-0' }, prep: { stage: 'whole', chopsLeft: 4 } })];
    });
    expect(run(start, 1, { ...REST, action: true }).types).toEqual(['chopped']);
  });

  it.each(['stove-0', 'table-0'])('puts food down on %s and picks it up again', (id) => {
    const down = press(scene((s) => {
      chefBy(s, stationAt(id));
      s.foods = [steak()];
    }));
    expect(food(down.state).place).toEqual({ in: 'station', id });
    expect(food(press(down.state).state).place).toEqual({ in: 'hand' });
  });

  it('bins food, and never puts meat on a chopping board', () => {
    const at = (id: string) => scene((s) => {
      chefBy(s, stationAt(id));
      s.foods = [steak()];
    });
    expect(press(at('bin-0')).state.foods).toEqual([]);
    expect(intentOf(at('board-0'))).not.toMatchObject({ to: { id: 'board-0' } });
  });
});

describe('serving', () => {
  it('a human pays for the right good dish and leaves', () => {
    const { state, types } = serve('human', {});
    expect(types).toEqual(['fed']);
    expect(state.score).toMatchObject({ fed: 1, reputation: 5 });
    expect(state.score.coins).toBeGreaterThan(0);
    expect(state.foods).toEqual([]);
    expect(run(state, 5).state.customers).toEqual([]);
  });

  it.each([['a raw', { prep: raw }], ['the wrong', { ingredient: 'fish' }]] as const)('a human refuses %s dish and stays', (_, dish) => {
    const { state, types } = serve('human', dish);
    expect(types).toEqual(['refused']);
    expect(state.foods).toHaveLength(1);
    expect(state.score).toMatchObject({ coins: 0, reputation: 5 });
    expect(state.customers[0]?.phase.is).toBe('seated');
  });

  const bad = [
    ['burnt', { prep: burnt }],
    ['rotten', { rot: 1 }],
    ['poisonous', { ingredient: 'mushroom', prep: { stage: 'sliced', poisonous: true } }],
  ] as const;
  it.each(bad)('%s food turns a human after 2.6 s and costs 1 reputation', (_, dish) => {
    const { state } = serve('human', dish);
    expect(state.score).toMatchObject({ coins: 0, reputation: 4 });
    expect(run(state, 2.5).state.customers[0]?.kind).toBe('human');
    const later = run(state, 2.7).state;
    expect(later.customers[0]?.kind).toBe('zombie');
    expect(later.score.turned).toBe(1);
  });

  it.each(bad)('%s food pays when a zombie eats it', (_, dish) => {
    const { state, types } = serve('zombie', dish);
    expect(types).toEqual(['fed']);
    expect(state.score.coins).toBeGreaterThan(0);
  });

  it.each([['good', {}], ['raw', { prep: raw }]] as const)('a zombie refuses %s food', (_, dish) => {
    const { state, types } = serve('zombie', dish);
    expect(types).toEqual(['refused']);
    expect(state.foods).toHaveLength(1);
  });
});

describe('patience and zombies', () => {
  it('a human leaves when patience ends and costs 1 reputation', () => {
    const start = scene((s) => (s.customers = [guest('human')]), { patience: 20 });
    expect(run(start, 19.9).state.score.reputation).toBe(5);
    const after = run(start, 20.1);
    expect(after.types).toEqual(['stormedOut']);
    expect(after.state.score.reputation).toBe(4);
  });

  it('a zombie breaks loose, bites the chef for one life, and leaves', () => {
    const start = scene((s) => (s.customers = [guest('zombie')]), { zpatience: 15 });
    expect(run(start, 14.9).types).toEqual([]);
    const { state, types } = run(start, 25);
    expect(types).toEqual(['brokeLoose', 'bitten']);
    expect(state.score).toMatchObject({ lives: 3, bites: 1, reputation: 5 });
    expect(state.customers).toEqual([]);
  });

  it('a loose zombie bites the nearer human, who turns, and then hunts on', () => {
    const start = scene((s) => {
      s.chef.at = { x: 0, z: 2 };
      s.customers = [guest('zombie', 0, 0.001), guest('human', 1)];
    });
    const { state, events } = run(start, 1);
    expect(events).toContainEqual(expect.objectContaining({ type: 'bitten', victim: 'human' }));
    expect(state.customers.map((c) => c.phase.is)).toEqual(['loose', 'turning']);
    const later = run(state, 11);
    expect(later.events.map((e) => e.type)).toEqual(['turned', 'bitten']);
    expect(later.state.score).toMatchObject({ lives: 3, turned: 1, bites: 2, reputation: 5 });
  });

  it('a zombie chews for 3.5 s after it bit a guest, so the next one can still be saved', () => {
    const start = scene((s) => {
      s.chef.at = { x: 3.5, z: 2 };
      s.customers = [guest('zombie', 0, 0.001), guest('human', 1), guest('human', 2)];
    });
    const bitten = (seconds: number) => run(start, seconds).types.filter((type) => type === 'bitten').length;
    expect([bitten(3.5), bitten(5.5)]).toEqual([1, 2]);
  });

  const loose = (s: Parameters<NonNullable<Parameters<typeof scene>[0]>>[0]) => {
    s.chef.at = { x: 0, z: 1.6 };
    s.chef.facing = { x: 1, z: 0 };
    s.customers = [{ id: 200, kind: 'zombie', wants: 'meat', at: { x: 1, z: 1.6 }, phase: { is: 'loose', dazed: 0 } }];
  };

  it('bad food thrown at a loose zombie calms it', () => {
    const { state, types } = press(scene((s) => {
      loose(s);
      s.foods = [steak({ prep: burnt })];
    }));
    expect(types).toEqual(['thrown']);
    expect(run(state, 5).types).toEqual(['calmed']);
    expect(run(state, 5).state).toMatchObject({ customers: [], score: { lives: 4 } });
  });

  it.each([['burnt', burnt, 4], ['raw', raw, 3]] as const)('%s food on the floor near a loose zombie', (_, prep, lives) => {
    const start = scene((s) => {
      loose(s);
      s.foods = [steak({ prep, place: { in: 'floor', at: { x: 0.6, z: 1.6 } } })];
    });
    expect(run(start, 5).state.score.lives).toBe(lives);
  });
});

describe('moving', () => {
  it('reaches 5.2 m/s, and a wobbly chef gets going later', () => {
    const travelled = (wobble: number, seconds: number): number => {
      const start = scene((s) => (s.chef.at = { x: -2.2, z: -0.75 }), { wobble });
      return run(start, seconds, { ...REST, x: 1 }).state.chef.at.x + 2.2;
    };
    expect(travelled(0, 0.7) - travelled(0, 0.5)).toBeCloseTo(5.2 * 0.2, 1);
    expect(travelled(100, 0.3)).toBeLessThan(travelled(0, 0.3) * 0.6);
  });

  it('nobody ever stands inside furniture, whatever is pressed', () => {
    let state = shiftOf(5, { ...PRESETS.Nightmare, lives: 6 });
    for (let i = 0; i < 6000; i++) {
      const a = Math.floor(i / 40) * 2.4;
      state = step(state, { x: Math.cos(a), z: Math.sin(a), action: i % 7 === 0, skill: i % 90 === 0 ? 'dash' : null }).state;
      for (const { at } of [state.chef, ...state.customers]) {
        const hit = FURNITURE.some((r) => at.x > r.x0 && at.x < r.x1 && at.z > r.z0 && at.z < r.z1);
        expect(hit, `step ${i} at ${at.x},${at.z}`).toBe(false);
      }
    }
  });

  it('every station can be reached on foot from the door', () => {
    for (const { at, id } of STATIONS) {
      const goal = standable(at);
      let here = DOOR;
      for (let hops = 0; hops < 10 && here !== goal; hops++) here = nextStop(here, goal);
      expect(here, id).toBe(goal);
    }
  });
});

describe('the shift', () => {
  it('starts with the set lives and 5 reputation, and ends as survived on time', () => {
    const start = scene(undefined, { shift: 90, lives: 4 });
    expect(start.score).toMatchObject({ lives: 4, reputation: 5, coins: 0 });
    expect(run(start, 89.9).state.result).toBeNull();
    const end = run(start, 95);
    expect(end.state).toMatchObject({ result: 'survived', tick: 5400 });
    expect(end.types).toEqual(['ended']);
  });

  it('ends as eaten at 0 lives and closed at 0 reputation', () => {
    const eaten = scene((s) => (s.customers = [guest('zombie', 0, 0.001)]), { lives: 1 });
    expect(run(eaten, 10).state.result).toBe('eaten');
    const closed = scene((s) => {
      s.score.reputation = 1;
      s.customers = [guest('human', 0, 0.001)];
    });
    expect(run(closed, 1).state.result).toBe('closed');
  });

  it('customers come about every `spawn` seconds, faster at the end, and `zombie` percent are zombies', () => {
    const arrivals = { early: 0, late: 0, zombies: 0 };
    const settings = { ...PRESETS.Normal, shift: 300, spawn: 6, zombie: 30, horde: 0, lives: 1e6 };
    for (let seed = 1; seed <= 20; seed++) {
      let state: GameState = { ...shiftOf(seed, settings), settings };
      const seen = new Set<number>();
      while (!state.result) {
        state = step(state, REST).state;
        const fresh = state.customers.filter((c) => !seen.has(c.id));
        for (const c of fresh) {
          seen.add(c.id);
          arrivals[state.tick < 9000 ? 'early' : 'late']++;
          if (c.kind === 'zombie') arrivals.zombies++;
        }
        state = { ...state, customers: [], score: { ...state.score, reputation: 5 } }; // seats never fill up
      }
    }
    const total = arrivals.early + arrivals.late;
    expect(total / 20).toBeGreaterThan(45);
    expect(total / 20).toBeLessThan(58);
    expect(arrivals.late).toBeGreaterThan(arrivals.early * 1.2);
    expect(arrivals.zombies / total).toBeCloseTo(0.3, 1);
  });

  it('leaves the state it was given untouched', () => {
    const start = scene((s) => (s.customers = [guest('human')]));
    const before = JSON.stringify(start);
    step(start, { x: 1, z: 0, action: true, skill: 'dash' });
    expect(JSON.stringify(start)).toBe(before);
  });

  it('a slider moved mid-shift applies at once and keeps lost lives lost', () => {
    const hurt = scene((s) => (s.score.lives = 1), { lives: 3 });
    const easier = retune(hurt, { ...hurt.settings, lives: 5, shift: 90 });
    expect(easier.score.lives).toBe(3);
    expect(run(easier, 90).state.result).toBe('survived');
  });
});
