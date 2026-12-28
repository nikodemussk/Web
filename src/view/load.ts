import type { Object3D } from 'three';
import { COUNTER, GRID, ROOM, tileCentre, type Point } from '../data/kitchen.ts';
import type { Layout, Placed } from '../game/index.ts';
import { angleTo, clamp, follow, mix, type Moment } from './motion.ts';

/** One thing of the kitchen: where it stands or came from, and who carries it. */
interface Haul { readonly placed: Placed; readonly layout: Layout; readonly by: Object3D | null }

/** Metres from the chef to the middle of his load. */
const REACH = 0.68;
/** How high he holds it, and how high when he has to get it over something. */
const [LOW, HIGH] = [0.42, 1.02];
/** How fast it comes up, goes down and turns. */
const LIFT = 9;
/** Loads this near to something else would go through it. */
const TOO_CLOSE = GRID.cell * 0.97;
const HALF = GRID.cell / 2;

const isOver = ({ x, z }: Point, layout: Layout): boolean =>
  z < COUNTER.z1 + HALF && x < COUNTER.x1 + HALF ||
  layout.map(tileCentre).some((at) => Math.max(Math.abs(at.x - x), Math.abs(at.z - z)) < TOO_CLOSE);

/** In front of the chef, but never through a wall. */
function heldAt({ position, rotation }: Object3D): Point {
  return {
    x: clamp(position.x + Math.sin(rotation.y) * REACH, ROOM.x0 + HALF, ROOM.x1 - HALF),
    z: Math.max(position.z + Math.cos(rotation.y) * REACH, ROOM.z0 + HALF),
  };
}

/** Moves things between the floor and the chef's hands. */
export function createLoad() {
  /** For everything that is up: how far it is from the floor (0) to his hands (1), and where he last held it. */
  const up = new Map<Object3D, { share: number; height: number; at: Point; turn: number }>();
  return (thing: Object3D, { placed, layout, by }: Haul, now: Moment): void => {
    const home = tileCentre(placed);
    const load = up.get(thing) ?? { share: 0, height: LOW, at: home, turn: 0 };
    load.share = by ? mix(load.share, 1, follow(LIFT, now)) : mix(load.share, 0, follow(LIFT * 1.6, now));
    if (by) {
      load.at = heldAt(by);
      load.turn = by.rotation.y;
      load.height = mix(load.height, isOver(load.at, layout) ? HIGH : LOW, follow(LIFT, now));
      up.set(thing, load);
    } else if (load.share < 0.01) {
      up.delete(thing);
      load.share = 0;
    }
    thing.position.set(mix(home.x, load.at.x, load.share), load.height * load.share, mix(home.z, load.at.z, load.share));
    thing.rotation.y = angleTo(0, load.turn) * load.share;
  };
}
