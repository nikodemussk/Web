import * as THREE from 'three';
import { idsOf } from '../data/ids.ts';
import { ITEMS, type ItemId } from '../data/items.ts';
import { DOOR, type Point } from '../data/kitchen.ts';
import type { Layout, Placed } from '../game/index.ts';
import { createLoad } from './load.ts';
import { createShade } from './shade.ts';
import { meshesOf, partsOf, type Models } from './models.ts';
import { clamp, follow, mix, type Moment } from './motion.ts';
import { createCoat, createPainted } from './surface.ts';

/** What the chef carries, and the chef. */
interface Carried { readonly thing: Placed; readonly by: THREE.Object3D }

export interface Room {
  readonly root: THREE.Object3D;
  /** Height of the spot where food lies on a station. */
  readonly heightOf: (stationId: string) => number;
  /** Puts the equipment where the layout says, and what is carried in front of the chef. */
  readonly arrange: (layout: Layout, carried: Carried | null, now: Moment) => void;
  /** The door opens for whoever is near it. */
  readonly swing: (people: readonly Point[], now: Moment) => void;
}

/** Where food lies that was dropped. */
export const FLOOR_HEIGHT = 0.02;

const DOOR_REACH = 0.9;
const WIDE_OPEN = 1.35;
const ITEM_IDS = idsOf(ITEMS);
const NO_SHADOW = ['floor', 'slate', 'glass', 'sign'];

function dress(root: THREE.Object3D): void {
  const coat = createCoat('skin');
  for (const mesh of meshesOf(root)) {
    mesh.receiveShadow = true;
    const { material } = mesh;
    if (Array.isArray(material)) continue;
    mesh.castShadow = !NO_SHADOW.includes(material.name);
    if (material.name === 'solid' || material.name === 'glass') mesh.material = createPainted(material, coat);
    if (material instanceof THREE.MeshStandardMaterial) sharpen(material);
  }
}

function sharpen({ map, normalMap, roughnessMap }: THREE.MeshStandardMaterial): void {
  for (const texture of [map, normalMap, roughnessMap]) if (texture) texture.anisotropy = 4;
}

/** One copy of a unit model for everything the player owns. */
function createEquipment(root: THREE.Object3D, unitOf: (item: ItemId) => THREE.Object3D) {
  const things = new Map<string, THREE.Object3D>();
  const shade = createShade();
  const moveLoad = createLoad();
  let shown: Layout = [];
  const add = (id: string, item: ItemId): void => {
    const thing = unitOf(item).clone().add(shade.clone());
    things.set(id, thing);
    root.add(thing);
  };
  return (layout: Layout, carried: Carried | null, now: Moment): void => {
    const all = carried ? [...layout, carried.thing] : layout;
    if (layout !== shown) {
      for (const { id, item } of all) if (!things.has(id)) add(id, item);
      const here = new Set(all.map(({ id }) => id));
      things.forEach((thing, id) => (thing.visible = here.has(id)));
      shown = layout;
    }
    for (const placed of all) {
      const thing = things.get(placed.id);
      if (thing) moveLoad(thing, { placed, layout, by: placed === carried?.thing ? carried.by : null }, now);
    }
  };
}

export function createRoom(models: Models): Room {
  const root = models('kitchen');
  const units = ITEM_IDS.flatMap((item) => [`unit:${item}`, `top:${item}`] as const);
  const part = partsOf('kitchen', root, ['door:left', 'door:right', ...units]);
  dress(root);
  for (const item of ITEM_IDS) part(`unit:${item}`).removeFromParent();
  const arrange = createEquipment(root, (item) => part(`unit:${item}`));
  let layout: Layout = [];
  let open = 0;
  return {
    root,
    arrange(next, carried, now) {
      layout = next;
      arrange(next, carried, now);
    },
    heightOf(stationId) {
      const placed = layout.find(({ id }) => id === stationId);
      return placed ? part(`top:${placed.item}`).position.y : FLOOR_HEIGHT;
    },
    swing(people, now) {
      const near = Math.max(0, ...people.map(({ x, z }) => 1 - Math.hypot(x - DOOR.x, z - DOOR.z) / DOOR_REACH));
      const goal = clamp(near * 2.5);
      open = mix(open, goal, follow(goal > open ? 14 : 2.2, now)); // falls shut slowly behind them
      part('door:left').rotation.y = open * WIDE_OPEN;
      part('door:right').rotation.y = -open * WIDE_OPEN;
    },
  };
}
