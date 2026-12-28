import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/data/difficulty.ts';
import { INVENTORY } from '../src/data/items.ts';
import { DOOR, GRID, SEATS } from '../src/data/kitchen.ts';
import { NIGHTS } from '../src/data/nights.ts';
import { SKILL_IDS, SKILLS } from '../src/data/skills.ts';
import {
  arrange, goalsOf, intentOf, moveItem, planOf, setUp, skillsAfter, spotsOf, startShift, step, waitFor, type GameState, type Input, type Layout,
} from '../src/game/index.ts';
import {
  advance, chooseNight, followingNight, newsAfter, openKitchen, openMenu, rearrange, resetKitchen, startPlaying, wonNights, type Save, type Session,
} from '../src/session/index.ts';
import { press, REST, run, scene, steak } from './helpers.ts';

const ALL = NIGHTS.length;
const full = arrange(ALL, {});
const tileOf = (layout: Layout, id: string) => {
  const { col, row } = layout.find((placed) => placed.id === id) ?? { col: NaN, row: NaN };
  return { col, row };
};
const moved = (layout: Layout, id: string, [col, row]: readonly [number, number]) => {
  const result = moveItem(layout, id, { col, row });
  if ('problem' in result) throw new Error(result.problem);
  return result.layout;
};
/** Walks from the door to a station the way everybody does. */
const reaches = (layout: Layout, id: string): boolean => {
  const { stations, standable, nextStop } = planOf({ layout });
  const goal = standable(stations.find((s) => s.id === id)?.at ?? DOOR);
  let here = standable(DOOR);
  for (let hops = 0; hops < 40 && here !== goal; hops++) here = nextStop(here, goal);
  return here === goal && Math.hypot(goal.x - (stations.find((s) => s.id === id)?.at.x ?? 0), goal.z - (stations.find((s) => s.id === id)?.at.z ?? 0)) < 0.85;
};

describe('moving equipment', () => {
  it('puts a stove on a free tile, and the rules use it there', () => {
    const layout = moved(full, 'stove-0', [6, 5]);
    expect(tileOf(layout, 'stove-0')).toEqual({ col: 6, row: 5 });
    const spots = spotsOf(layout);
    const state = startShift(1, setUp({ settings: PRESETS.Normal, night: 5, won: ALL, spots }));
    const at = planOf(state).stations.find((s) => s.id === 'stove-0')?.at ?? DOOR;
    const cooking: GameState = {
      ...state, chef: { ...state.chef, at: { x: at.x, z: at.z + 0.62 }, facing: { x: 0, z: -1 } }, foods: [steak({ prep: { stage: 'heating', heat: 0 } })],
    };
    expect(intentOf(cooking)).toMatchObject({ do: 'put', to: { id: 'stove-0' } });
    expect(press(cooking).state.foods[0]?.place).toEqual({ in: 'station', id: 'stove-0' });
  });

  it('swaps two things when the tile is taken', () => {
    const layout = moved(full, 'stove-0', [8, 3]);
    expect(tileOf(layout, 'stove-0')).toEqual(tileOf(full, 'table-0'));
    expect(tileOf(layout, 'table-0')).toEqual(tileOf(full, 'stove-0'));
  });

  it('refuses tiles outside, on the way along the counter, and any that wall something in', () => {
    expect(moveItem(full, 'stove-0', { col: 13, row: 3 })).toEqual({ problem: 'outside' });
    expect(moveItem(full, 'stove-0', { col: 4, row: 0 })).toEqual({ problem: 'counter' });
    const corner = moved(moved(full, 'table-0', [11, 6]), 'table-1', [12, 4]);
    expect(moveItem(corner, 'table-2', { col: 11, row: 5 })).toEqual({ problem: 'blocked' });
  });

  it('keeps every station within reach from the door after 300 random moves', () => {
    let layout = full;
    let accepted = 0;
    for (let i = 0; i < 300; i++) {
      const id = INVENTORY[(i * 7) % INVENTORY.length]?.id ?? '';
      const result = moveItem(layout, id, { col: (i * 5 + Math.floor(i / 9)) % GRID.cols, row: (i * 3 + Math.floor(i / 7)) % GRID.rows });
      if ('problem' in result) continue;
      accepted++;
      ({ layout } = result);
      if (i % 10 === 0) for (const placed of layout) expect(reaches(layout, placed.id), `${placed.id} after move ${i}`).toBe(true);
    }
    expect(accepted).toBeGreaterThan(100);
  });
});

describe('a saved kitchen', () => {
  it('keeps the places when more is unlocked, and finds another tile for what is new', () => {
    const taken = INVENTORY.find(({ id }) => id === 'stove-2')?.home ?? { col: 0, row: 0 };
    const spots = { 'board-0': taken };
    const later = arrange(3, spots);
    expect(tileOf(later, 'board-0')).toEqual(taken);
    expect(tileOf(later, 'stove-2')).not.toEqual(taken);
    expect(new Set(later.map(({ col, row }) => `${col},${row}`)).size).toBe(later.length);
  });

  it('from a broken save still gives a kitchen where everything can be reached', () => {
    const nonsense = Object.fromEntries(INVENTORY.map(({ id }) => [id, { col: 0, row: 0 }]));
    const layout = arrange(ALL, nonsense);
    expect(layout).toHaveLength(INVENTORY.length);
    for (const { id } of layout) expect(reaches(layout, id), id).toBe(true);
  });
});

describe('the campaign', () => {
  it('is possible on every night: the menu, the seats and the way to every station', () => {
    NIGHTS.forEach(({ seats, stars }, night) => {
      const layout = arrange(night, {});
      const kinds = new Set(planOf({ layout }).stations.map((s) => s.kind));
      expect([...kinds].sort(), `night ${night + 1}`).toEqual(['bin', 'board', 'counter', 'crate', 'stove']);
      for (const { id } of layout) expect(reaches(layout, id), `${id} on night ${night + 1}`).toBe(true);
      expect(seats).toBeLessThanOrEqual(SEATS.length);
      expect([...stars].sort((a, b) => a - b)).toEqual(stars);
    });
  });

  it('gives something new after every one of the first nine nights, and nothing that cannot be won', () => {
    for (let won = 1; won < ALL; won++) expect(newsAfter(won).length, `night ${won}`).toBeGreaterThan(0);
    expect(Math.max(...INVENTORY.map(({ after }) => after), ...SKILL_IDS.map((id) => SKILLS[id].after))).toBeLessThan(ALL);
  });

  it('only guests what there is a crate for', () => {
    let state = startShift(2, setUp({ settings: { ...PRESETS.Normal, spawn: 3 }, night: 0, won: 0, spots: {} }));
    const wants = new Set<string>();
    for (let i = 0; i < 60 * 60; i++) {
      state = { ...step(state, REST).state, score: { ...state.score, reputation: 5, lives: 4 } };
      state.customers.forEach((c) => wants.add(c.wants));
    }
    expect([...wants].sort()).toEqual(['meat', 'mushroom']);
  });

  it('asks for more coins when the shift is longer or busier', () => {
    const { Normal } = PRESETS;
    expect(goalsOf(0, Normal)).toEqual(NIGHTS[0]?.stars);
    expect(goalsOf(0, { ...Normal, shift: Normal.shift * 1.5 })[0]).toBeGreaterThan(goalsOf(0, Normal)[0] ?? 0);
    expect(goalsOf(0, { ...Normal, spawn: Normal.spawn * 2 })[0]).toBeLessThan(goalsOf(0, Normal)[0] ?? 0);
  });
});

describe('winning a night', () => {
  const FRESH: Save = { settings: PRESETS.Normal, records: [], spots: {}, muted: false };
  const end = (session: Session, coins: number): Session => {
    const last = { ...session.next, tick: session.next.settings.shift * 60 - 1, score: { ...session.next.score, coins } };
    return advance({ ...session, prev: last, next: last }, REST).session;
  };
  const first = startPlaying(openMenu(FRESH, 1), 2);
  const [one = 0, two = 0] = goalsOf(0, PRESETS.Normal);

  it('opens the next one with new equipment', () => {
    expect(first.next.layout.some(({ id }) => id === 'crate-fish')).toBe(false);
    const won = end(first, two);
    expect(won).toMatchObject({ phase: 'over', outcome: { stars: 2, wonBefore: 0 }, save: { records: [{ stars: 2, coins: two }] } });
    const second = startPlaying(chooseNight(won, followingNight(won)), 3);
    expect(second.night).toBe(1);
    expect(second.next.layout.some(({ id }) => id === 'crate-fish')).toBe(true);
  });

  it('needs the first star, and closed nights cannot be chosen', () => {
    const poor = end(first, one - 1);
    expect(poor).toMatchObject({ outcome: { stars: 0 } });
    expect(wonNights(poor.save.records)).toBe(0);
    expect(followingNight(poor)).toBe(0);
    expect(chooseNight(poor, 1).night).toBe(0);
  });

  it('a worse second try takes nothing away', () => {
    const again = end(startPlaying(end(first, two), 4), 0);
    expect(again.save.records).toEqual([{ stars: 2, coins: two }]);
  });
});

describe('the chef moves the kitchen', () => {
  const save: Save = { settings: PRESETS.Normal, records: [], spots: {}, muted: false };
  const kitchen = openKitchen(openMenu(save, 1));
  const everything = openKitchen(openMenu({ ...save, records: Array.from({ length: ALL }, () => ({ stars: 3, coins: 1 })) }, 1));
  const over = (col: number, row: number) => ({ top: { col, row }, floor: { col, row } });
  const home = tileOf(kitchen.next.layout, 'stove-0');
  const at = (session: Session, id = 'stove-0') => tileOf(session.next.layout, id);
  const point = (session: Session, [col, row]: readonly [number, number]) =>
    rearrange(rearrange(session, { do: 'press', aim: over(col, row) }), { do: 'release', aim: over(col, row) });
  const hold = (session: Session, input: Partial<Input>, steps: number): Session => {
    let now = session;
    for (let i = 0; i < steps; i++) now = advance(now, { ...REST, ...input }).session;
    return now;
  };
  /** Waits until the chef has done everything he was told, 12 seconds at most. */
  const work = (session: Session): Session => {
    let now = session;
    for (let i = 0; i < 720 && now.hand.errands.length > 0; i++) now = advance(now, REST).session;
    expect(now.hand.errands).toEqual([]);
    return now;
  };
  const lifted = work(point(kitchen, [home.col, home.row]));

  it('with keys he walks up, lifts, carries and puts down', () => {
    const { col, row } = tileOf(kitchen.next.layout, 'board-0');
    const beside = hold(work(point(kitchen, [col, row + 1])), { z: -1 }, 10);
    expect(beside.hand.at).toEqual({ col, row });
    const up = hold(hold(beside, { action: true }, 5), {}, 2);
    expect(up.hand.held?.id).toBe('board-0');
    expect(up.next.layout.some(({ id }) => id === 'board-0')).toBe(false);
    const away = hold(up, { z: 1 }, 20);
    const down = hold(away, { action: true }, 1);
    expect(down.hand.held).toBeNull();
    expect(at(down, 'board-0')).toEqual(away.hand.at);
    expect(down.save.spots['board-0']).toEqual(away.hand.at);
  });

  it('fetches what is pointed at and brings it where he is told, on foot', () => {
    expect(lifted.hand.held?.id).toBe('stove-0');
    const down = work(point(lifted, [5, 5]));
    expect(at(down)).toEqual({ col: 5, row: 5 });
    expect(down.save.spots['stove-0']).toEqual({ col: 5, row: 5 });
    expect(at(startPlaying(down, 9))).toEqual({ col: 5, row: 5 });
    expect(at(resetKitchen(down))).toEqual(home);
  });

  it('is slower with a load', () => {
    const run10 = (session: Session) => hold(session, { x: 1, z: 0.2 }, 10).next.chef.velocity.x;
    expect(run10(lifted)).toBeLessThan(run10({ ...lifted, hand: { ...lifted.hand, held: null } }) * 0.7);
  });

  it('dragging from a thing to a place gives him both errands, and a press on a table top means the table', () => {
    const behind = { top: home, floor: { col: home.col, row: home.row - 1 } };
    const told = rearrange(rearrange(kitchen, { do: 'press', aim: behind }), { do: 'release', aim: over(10, 5) });
    expect(told.hand.errands).toEqual([home, { col: 10, row: 5 }]);
    expect(at(work(told))).toEqual({ col: 10, row: 5 });
  });

  it('put down on something else, he takes that up. Nothing gets lost if the night opens then', () => {
    const bin = tileOf(kitchen.next.layout, 'bin-0');
    const swapped = work(point(lifted, [bin.col, bin.row]));
    expect(at(swapped)).toEqual(bin);
    expect(swapped.hand.held?.id).toBe('bin-0');
    const playing = startPlaying(swapped, 3);
    expect(at(playing, 'bin-0')).toEqual(home);
    expect(playing.next.layout).toHaveLength(kitchen.next.layout.length);
  });

  it('where nothing can stand he keeps it and says why. Escape takes it back', () => {
    const refused = work(point(lifted, [4, 0]));
    expect(refused.hand).toMatchObject({ held: { id: 'stove-0' }, problem: 'counter' });
    const back = work(rearrange(refused, { do: 'cancel' }));
    expect(back.hand.held).toBeNull();
    expect(at(back)).toEqual(home);
  });

  it('a key ends an errand, and pointing outside does nothing', () => {
    expect(hold(point(kitchen, [0, 2]), { x: 1 }, 1).hand.errands).toEqual([]);
    expect(point(kitchen, [-1, 2]).hand).toEqual(kitchen.hand);
  });

  it('gets every single thing to a far corner and back, in the full kitchen', () => {
    for (const { id, col, row } of everything.next.layout) {
      const far = work(point(work(point(everything, [col, row])), col < 6 ? [12, 6] : [2, 6]));
      expect(at(far, id), id).toEqual(col < 6 ? { col: 12, row: 6 } : { col: 2, row: 6 });
    }
  });

  it('any 60 errands leave a kitchen in which all can be reached', () => {
    let session = everything;
    for (let i = 0; i < 60; i++) {
      session = work(point(session, [(i * 7 + 3) % GRID.cols, (i * 5 + 1) % GRID.rows]));
      const all = session.hand.held ? [...session.next.layout, session.hand.held] : session.next.layout;
      expect(new Set(all.map(({ id }) => id)).size).toBe(everything.next.layout.length);
    }
    const { layout } = startPlaying(session, 1).next;
    for (const { id } of layout) expect(reaches(layout, id), id).toBe(true);
  });

  it('cannot move anything during a shift', () => {
    const playing = startPlaying(kitchen, 1);
    expect(rearrange(playing, { do: 'press', aim: over(home.col, home.row) })).toBe(playing);
  });
});

describe('better equipment', () => {
  const on = (id: string, food: Parameters<typeof steak>[0] = {}) => {
    const state = startShift(1, setUp({ settings: { ...PRESETS.Normal, horde: 0 }, night: 5, won: ALL, spots: {} }));
    return { ...state, spawnIn: 1e9, foods: [steak({ place: { in: 'station', id }, prep: { stage: 'heating', heat: 0 }, ...food })] };
  };
  const heatOf = (state: GameState) => (state.foods[0]?.prep.stage === 'heating' ? state.foods[0].prep.heat : NaN);

  it('a turbo stove cooks twice as fast but does not burn faster', () => {
    expect(heatOf(run(on('turbo-0'), 1).state)).toBeCloseTo(heatOf(run(on('stove-0'), 1).state) * 2);
    const burning = { prep: { stage: 'heating', heat: 1.1 } } as const;
    expect(heatOf(run(on('turbo-0', burning), 1).state)).toBeCloseTo(heatOf(run(on('stove-0', burning), 1).state));
  });

  it('a cold table stops rot, a compost box makes ammunition in seconds', () => {
    expect(run(on('cold-0'), 10).state.foods[0]?.rot).toBe(0);
    expect(run(on('compost-0'), 4).state.foods[0]?.rot).toBe(1);
    expect(run(on('table-0'), 4).state.foods[0]?.rot).toBeLessThan(0.2);
  });

  it('a butcher block needs half the chops', () => {
    const whole = on('block-0', { ingredient: 'mushroom', prep: { stage: 'whole', chopsLeft: 4 } });
    const { at } = planOf(whole).stations.find((s) => s.id === 'block-0') ?? { at: DOOR };
    const near = { ...whole, chef: { ...whole.chef, at: { x: at.x, z: at.z + 0.62 }, facing: { x: 0, z: -1 } } };
    expect(press(press(near).state).state.foods[0]?.prep.stage).toBe('sliced');
  });
});

describe('skills', () => {
  const use = (state: GameState, skill: 'dash' | 'squeak') => step(state, { ...REST, skill });
  const loose = (x: number, id: number) => ({ id, kind: 'zombie' as const, wants: 'meat' as const, at: { x, z: -0.75 }, phase: { is: 'loose' as const, dazed: 0 } });

  it('do nothing until they are unlocked', () => {
    const state = { ...scene(), skills: skillsAfter(0) };
    expect(waitFor(state, 'dash')).toBeNull();
    expect(use(state, 'dash').events).toEqual([]);
  });

  it('a yank throws the chef over 2 m ahead, and has to rest', () => {
    const start = scene((s) => {
      s.chef.at = { x: -2, z: -0.75 };
      s.chef.facing = { x: 1, z: 0 };
    });
    const leapt = use(start, 'dash');
    expect(leapt.events.map((e) => e.type)).toEqual(['leapt']);
    expect(run(leapt.state, 0.3).state.chef.at.x).toBeGreaterThan(0);
    expect(use(leapt.state, 'dash').events).toEqual([]);
    expect(use(run(leapt.state, 1.7).state, 'dash').events).toHaveLength(1);
  });

  it('a squeak stuns loose zombies near the chef, not those across the room', () => {
    const start = scene((s) => {
      s.chef.at = { x: 0, z: -0.75 };
      s.skills = [...skillsAfter(ALL)];
      s.customers = [loose(1.5, 1), loose(4, 2)];
    });
    const { customers } = run(use(start, 'squeak').state, 1).state;
    expect(customers[0]?.at.x).toBe(1.5);
    expect(customers[1]?.at.x).toBeLessThan(3.5);
  });

  it('steady hands and thick skin change the settings of the shift, not those of the player', () => {
    const { settings } = startShift(1, setUp({ settings: PRESETS.Normal, night: 9, won: 9, spots: {} }));
    expect(settings.burn).toBeCloseTo(PRESETS.Normal.burn * 1.6);
    expect(settings.lives).toBe(PRESETS.Normal.lives + 1);
  });
});
