import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import archFile from '../arch.json';
import { playShift } from '../contract.ts';
import { createClock } from '../src/app/clock.ts';
import { PRESETS } from '../src/data/difficulty.ts';
import { load, parseSave, store } from '../src/save/save.ts';
import { poseOf } from '../src/view/pose.ts';
import { createResolutionControl } from '../src/view/resolution.ts';
import { guest, scene } from './helpers.ts';

describe('a whole headless shift', () => {
  it('is the same for the same seed and differs for another', () => {
    expect(playShift(7, 'Normal', 'cook')).toEqual(playShift(7, 'Normal', 'cook'));
    expect(playShift(7, 'Normal', 'cook').hash).not.toBe(playShift(8, 'Normal', 'cook').hash);
  });

  it.each(['Chill', 'Normal', 'Nightmare'] as const)('on %s the cook bot earns coins and idling earns none', (preset) => {
    for (const seed of [1, 2, 3]) {
      expect(playShift(seed, preset, 'cook').fed).toBeGreaterThan(15);
      expect(playShift(seed, preset, 'idle')).toMatchObject({ coins: 0, fed: 0 });
    }
  });
});

describe('saved data', () => {
  it.each([null, 'x', 7, [], { settings: null, best: 'lots' }, { settings: { cook: NaN }, records: 4, spots: [1] }])('%j becomes a safe default', (raw) => {
    expect(parseSave(raw)).toEqual({ settings: PRESETS.Normal, records: [], spots: {}, muted: false });
  });

  it('clamps to the slider range, drops unknown keys, and survives broken JSON', () => {
    const { settings } = parseSave({ settings: { ...PRESETS.Chill, lives: 999, cheat: 1 } });
    expect(settings).toEqual({ ...PRESETS.Chill, lives: 6 });
    expect(load(() => ({ getItem: () => '{oops', setItem: () => {} })).records).toEqual([]);
  });

  it('comes back as it was stored', () => {
    const saved = { settings: PRESETS.Nightmare, records: [{ stars: 2, coins: 420 }], spots: { 'stove-0': { col: 6, row: 5 } }, muted: true };
    const box = new Map<string, string>();
    const target = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) };
    store(() => target, saved);
    expect(load(() => target)).toEqual(saved);
  });
});

describe('outer helpers', () => {
  it('the clock runs 60 steps a second at any frame rate and does not race after a stall', () => {
    for (const fps of [30, 60, 144]) {
      const clock = createClock();
      let steps = 0;
      for (let i = 0; i < fps * 10; i++) steps += clock(1000 / fps).steps;
      expect(Math.abs(steps - 600), `${fps} fps`).toBeLessThanOrEqual(1);
    }
    expect(createClock()(60_000).steps).toBe(5);
  });

  it('resolution drops when frames are slow and recovers when they are fast', () => {
    const control = createResolutionControl();
    const after = (ms: number): number => Array.from({ length: 1000 }, () => control(ms)).at(-1) ?? 0;
    expect(after(40)).toBe(0.5);
    expect(after(8)).toBe(2);
  });

  it('seated humans panic only while a zombie is loose', () => {
    const human = guest('human');
    expect(poseOf(scene(), human)).toBe('sit');
    const looseZombie = { ...guest('zombie', 1), kind: 'zombie' as const, phase: { is: 'loose' as const, dazed: 0 } };
    expect(poseOf(scene((s) => (s.customers = [looseZombie])), human)).toBe('panic');
  });
});

describe('boundaries in arch.json', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const arch: { rings: Record<string, number>; pure: string[] } = archFile;
  const files = Object.keys(arch.rings).flatMap((dir) => readdirSync(join(root, dir)).map((name) => ({ dir, name })));

  it.each(files)('$dir/$name imports only inwards', ({ dir, name }) => {
    const code = readFileSync(join(root, dir, name), 'utf8');
    for (const [, path = ''] of code.matchAll(/from '([^']+)'/g)) {
      if (!path.startsWith('.')) {
        expect(arch.pure, `${path} in a pure folder`).not.toContain(dir);
        continue;
      }
      const target = relative(root, dirname(join(root, dir, path)));
      if (target === dir) continue;
      expect(arch.rings[target], path).toBeLessThan(arch.rings[dir] ?? -1);
      if (target === 'src/game') expect(path).toMatch(/game\/index\.ts$/);
    }
    if (!arch.pure.includes(dir)) return;
    expect(code).not.toMatch(/\b(window|document|localStorage|navigator|performance|Date|Math\.random|setTimeout|fetch)\b/);
  });
});
