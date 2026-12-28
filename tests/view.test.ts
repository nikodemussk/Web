import { existsSync, statSync, readdirSync } from 'node:fs';
import { NodeIO, type Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { Group, Object3D, PerspectiveCamera, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { idsOf } from '../src/data/ids.ts';
import { ITEMS } from '../src/data/items.ts';
import { GRID, tileCentre, DOOR, ROOM, SEATS, type Point } from '../src/data/kitchen.ts';
import { RULES } from '../src/data/rules.ts';
import { badgesOf } from '../src/view/badges.ts';
import { frameRoom } from '../src/view/camera.ts';
import { paintOf } from '../src/view/dish.ts';
import { createEntrance } from '../src/view/entrance.ts';
import { createLoad } from '../src/view/load.ts';
import { CHEF_JOINTS, createGait } from '../src/view/gait.ts';
import { partsOf } from '../src/view/models.ts';
import { GUEST_JOINTS, lookOf, ZOMBIE_JOINTS } from '../src/view/person.ts';
import { EFFECTS } from '../src/view/resolution.ts';
import { guest, scene, steak } from './helpers.ts';

const MODELS = new URL('../public/models/', import.meta.url);
const HEADS = 1.7;

describe('the baked models', () => {
  const files = new Map<string, Document>();
  beforeAll(async () => {
    await MeshoptDecoder.ready;
    const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
    for (const name of readdirSync(MODELS)) files.set(name, await io.read(new URL(name, MODELS).pathname));
  });
  const nodesOf = (file: string) => new Map(files.get(`${file}.glb`)?.getRoot().listNodes().map((node) => [node.getName(), node]));

  it('have a unit for every item, around its own middle, and the door where the rules have it', () => {
    const nodes = nodesOf('kitchen');
    for (const item of idsOf(ITEMS)) {
      const [x = NaN, , z = NaN] = nodes.get(`unit:${item}`)?.getWorldTranslation() ?? [];
      expect([x, z], item).toEqual([0, 0]);
      expect(nodes.get(`top:${item}`)?.getTranslation()[1], item).toBeGreaterThan(0.7);
    }
    const [left = NaN] = nodes.get('door:left')?.getWorldTranslation() ?? [];
    const [right = NaN] = nodes.get('door:right')?.getWorldTranslation() ?? [];
    expect((left + right) / 2).toBeCloseTo(DOOR.x);
  });

  it.each([
    ['chef', CHEF_JOINTS],
    ...[0, 1, 2].map((id) => [lookOf('human', id), GUEST_JOINTS] as const),
    ...[0, 1, 2].map((id) => [lookOf('zombie', id), ZOMBIE_JOINTS] as const),
  ] as const)('%s has all its joints', (file, joints) => {
    const nodes = nodesOf(file);
    expect(joints.filter((joint) => !nodes.has(joint))).toEqual([]);
  });

  it('take 15 MB or less', () => {
    const textures = new URL('../public/textures/', import.meta.url);
    const folders = [MODELS, textures].filter((folder) => existsSync(folder));
    const bytes = folders.flatMap((folder) => readdirSync(folder).map((name) => statSync(new URL(name, folder)).size));
    expect(bytes.reduce((a, b) => a + b, 0)).toBeLessThan(15e6);
  });

  it('that lack a part are refused with the name of the file and the part', () => {
    const model = new Group().add(Object.assign(new Object3D(), { name: 'hip' }));
    expect(() => partsOf('chef', model, ['hip', 'hat'])).toThrow(/"chef\.glb" lacks: hat/);
  });
});

describe('the camera', () => {
  const corners = [0, GRID.cols - 1].flatMap((col) => [GRID.firstFreeRow, GRID.rows - 1].map((row) => tileCentre({ col, row })));
  const tables = corners.map(({ x, z }) => [`table at ${x},${z}`, new Vector3(x, 0.95, z)] as const);
  const guests = [
    ...SEATS.flatMap(({ id, stool, pass }) => [[`head ${id}`, new Vector3(stool.x, HEADS, stool.z)], [`pass ${id}`, new Vector3(pass.x, 0.95, pass.z)]] as const),
    ['order', new Vector3(SEATS.at(-1)?.stool.x, 2.6, SEATS.at(-1)?.stool.z)] as const,
    ['front', new Vector3(0, 0, 2.9)] as const,
  ];

  it.each([
    ['wide', 16 / 9, 'play', [...tables, ...guests]], ['phone on its side', 844 / 390, 'play', [...tables, ...guests]],
    /* An upright phone follows the chef. Every order must show while the chef is in the middle. */
    ['phone upright', 390 / 844, 'play', guests],
    ['wide', 16 / 9, 'overview', tables], ['square', 1, 'overview', tables], ['phone upright', 390 / 844, 'overview', tables],
  ] as const)('on a %s screen (%f) the %s view shows what it must', (_, aspect, shot, places) => {
    const { fov, pitch, distance, target } = frameRoom(aspect, shot);
    const camera = new PerspectiveCamera(fov, aspect, 0.1, 100);
    camera.position.set(0, target.y + Math.sin(pitch) * distance, target.z + Math.cos(pitch) * distance);
    camera.lookAt(0, target.y, target.z);
    camera.updateMatrixWorld();
    for (const [name, place] of places) {
      const { x, y } = place.clone().project(camera);
      expect(Math.max(Math.abs(x), Math.abs(y)), name).toBeLessThan(1);
    }
  });
});

describe('the signs', () => {
  it('show what a seated guest wants, how long they will wait, and that a zombie wants bad food', () => {
    const state = scene((s) => (s.customers = [guest('human', 0, 0.8), guest('zombie', 1, 0.1), { ...guest('human', 2), phase: { is: 'arriving', seat: 2 } }]));
    expect(badgesOf(state)).toMatchObject([
      { icon: 'meat', tone: 'human', share: 0.8, urgent: false },
      { icon: 'rotten', tone: 'zombie', share: 0.1, urgent: true },
    ]);
  });

  it.each([[0.5, 'cooking'], [1.1, 'ready'], [1.7, 'burning']] as const)('at heat %f the stove says %s', (heat, tone) => {
    const on = (id: string) => scene((s) => (s.foods = [steak({ place: { in: 'station', id }, prep: { stage: 'heating', heat } })]));
    expect(badgesOf(on('stove-1'))).toMatchObject([{ tone, urgent: tone === 'burning' }]);
    expect(badgesOf(on('table-1'))).toEqual([]);
  });

  it('count chops, and stop when food is burnt or sliced', () => {
    const board = { in: 'station', id: 'board-0' } as const;
    const mushroom = (prep: ReturnType<typeof steak>['prep']) => badgesOf(scene((s) => (s.foods = [steak({ ingredient: 'mushroom', place: board, prep })])));
    expect(mushroom({ stage: 'whole', chopsLeft: 1 })).toMatchObject([{ tone: 'chopping', share: 0.75 }]);
    expect(mushroom({ stage: 'sliced', poisonous: true })).toEqual([]);
    expect(badgesOf(scene((s) => (s.foods = [steak({ place: { in: 'station', id: 'stove-0' }, prep: { stage: 'heating', heat: 2 } })])))).toEqual([]);
  });
});

describe('how food looks', () => {
  const heated = (heat: number, rot = 0) => paintOf(steak({ prep: { stage: 'heating', heat }, rot }));

  it('is different for burnt, rotten and poisonous food', () => {
    const poison = paintOf(steak({ ingredient: 'mushroom', prep: { stage: 'sliced', poisonous: true } }));
    const looks = [heated(1), heated(2), heated(1, 1), poison].map((paint) => JSON.stringify(paint));
    expect(new Set(looks).size).toBe(4);
  });

  it('browns while it cooks, darkens before it burns, and turns green before it is rotten', () => {
    expect(heated(0).amount).toBe(0);
    expect(heated(0.9).amount).toBeGreaterThan(heated(0.4).amount);
    expect(heated(1.9).amount).toBeGreaterThan(heated(1.2).amount);
    expect(heated(1, 0.95).tint).toEqual(heated(1, 1).tint);
    expect(heated(1, 0.95).amount).toBeLessThan(heated(1, 1).amount);
  });
});

describe('someone who comes in', () => {
  const STEP = 1 / 60;
  /** The way of the rules: from the doorway straight to the stool. */
  const ruled = (stool: Point, seconds: number): Point => {
    const share = Math.min(1, (seconds * RULES.walkSpeed) / Math.hypot(stool.x - DOOR.x, stool.z - DOOR.z));
    return { x: DOOR.x + (stool.x - DOOR.x) * share, z: DOOR.z + (stool.z - DOOR.z) * share };
  };

  it.each(SEATS)('starts out of sight, passes through the door and ends on $id', ({ stool }) => {
    const enter = createEntrance(true);
    const way = Array.from({ length: 180 }, (_, i) => enter(ruled(stool, i * STEP), STEP));
    expect(way[0]?.at.x).toBeGreaterThan(DOOR.x + 0.8);
    const inWall = way.filter(({ at }) => Math.abs(at.z - ROOM.z0) < 0.25);
    expect(inWall.every(({ at }) => Math.abs(at.x - DOOR.x) < 0.1)).toBe(true);
    expect(way.filter(({ isLate }) => isLate).length * STEP).toBeLessThan(1.8);
    const end = way.at(-1);
    expect(end?.isLate).toBe(false);
    expect(end?.at.x).toBeCloseTo(stool.x);
    expect(end?.at.z).toBeCloseTo(stool.z);
  });

  it('is where the rules say when they were already inside', () => {
    expect(createEntrance(false)({ x: 1, z: 1 }, STEP)).toEqual({ at: { x: 1, z: 1 }, isLate: false });
  });
});

describe('the rat', () => {
  it('pulls to the side the player steers to, and lets go when the player does', () => {
    const measure = createGait(new Object3D());
    const running = scene((s) => (s.chef = { ...s.chef, facing: { x: 0, z: 1 }, velocity: { x: 0, z: 5 } }));
    const steering = scene((s) => (s.chef = { ...s.chef, facing: { x: 1, z: 0 }, velocity: { x: 0.4, z: 4.9 } }));
    const now = { time: 1, seconds: 1 / 60 };
    const pull = (prev: typeof running, next: typeof running) => {
      let last = measure({ prev, next, isLoaded: false }, now).pull;
      for (let i = 0; i < 10; i++) last = measure({ prev, next, isLoaded: false }, now).pull;
      return { ...last };
    };
    expect(pull(running, running).right).toBeCloseTo(0);
    expect(pull(running, steering).right).toBeGreaterThan(0.5);
    const slowing = scene((s) => (s.chef = { ...s.chef, facing: { x: 1, z: 0 }, velocity: { x: 0.2, z: 2 } }));
    expect(Math.abs(pull(steering, slowing).right)).toBeLessThan(0.3);
  });
});

describe('quality', () => {
  it('never costs more on a lower step', () => {
    const steps = ([0.5, 0.75, 1, 1.5, 2] as const).map((ratio) => EFFECTS[ratio]);
    const costs = steps.map(({ shadow, furShells, samples, bloom, grain }) => [shadow.size / shadow.every, furShells, samples, Number(bloom), Number(grain)]);
    costs.slice(1).forEach((cost, i) => cost.forEach((value, k) => expect(value).toBeGreaterThanOrEqual(costs[i]?.[k] ?? 0)));
  });
});

describe('a carried stove', () => {
  const placed = { id: 'stove-0', item: 'stove', col: 3, row: 3 } as const;
  const show = (chef: { x: number; z: number }, layout: readonly { id: string; item: 'stove'; col: number; row: number }[] = []) => {
    const [move, thing, by] = [createLoad(), new Object3D(), new Object3D()];
    by.position.set(chef.x, 0, chef.z);
    const wait = (carrier: Object3D | null) => {
      for (let i = 0; i < 90; i++) move(thing, { placed, layout, by: carrier }, { time: i / 60, seconds: 1 / 60 });
      return thing.position.clone();
    };
    return { up: wait(by), down: wait(null) };
  };

  it('rises in front of the chef and comes down on its tile', () => {
    const { up, down } = show({ x: 0.7, z: 1 });
    expect(up.y).toBeGreaterThan(0.3);
    expect(up.z).toBeGreaterThan(1.5);
    expect(down.y).toBe(0);
    expect(down.x).toBeCloseTo(-4.55 + 3.5 * 0.7);
  });

  it('goes over what is in the way, and never through a wall', () => {
    const inTheWay = { ...placed, id: 'stove-1', col: 7, row: 4 };
    expect(show({ x: 0.7, z: 0.6 }, [inTheWay]).up.y).toBeGreaterThan(show({ x: 0.7, z: 0.6 }).up.y + 0.4);
    expect(show({ x: 4.28, z: 1 }).up.x).toBeLessThanOrEqual(4.2);
  });
});
