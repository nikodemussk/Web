import * as THREE from 'three';
import { ROOM, type Point } from '../data/kitchen.ts';
import { clamp, follow, mix, type Moment } from './motion.ts';

interface Framing { readonly fov: number; readonly pitch: number; readonly distance: number; readonly target: { readonly y: number; readonly z: number } }

const DEGREES = Math.PI / 180;
/** Tall screens look more from above, because they have height to spare and width to save. */
const LANDSCAPE = { fov: 30, pitch: 47 * DEGREES };
const PORTRAIT = { fov: 30, pitch: 57 * DEGREES };

/** The whole room from higher up, for moving furniture. */
const OVERVIEW_PITCH = 62 * DEGREES;
/** An upright screen shows this share of the width and follows the chef. The whole room would be too small to read. */
const PORTRAIT_WIDTH = 0.88;

/** What must stay on screen: the front of the floor, the tables at its sides, and the orders above the guests. */
const CORNERS = [
  { x: ROOM.x1 * 0.9, y: 0, z: ROOM.z1 - 0.1 }, { x: ROOM.x1, y: 0.95, z: 2.2 }, { x: ROOM.x1, y: 0, z: ROOM.z0 }, { x: ROOM.x1 * 0.85, y: 2.75, z: ROOM.z0 + 0.5 },
];
/** Moving furniture needs the whole floor. The wall behind the guests may hide under the bar on the screen. */
const OVERVIEW_CORNERS = [{ x: ROOM.x1, y: 0, z: ROOM.z1 + 0.15 }, { x: ROOM.x1, y: 0.95, z: 2.75 }, { x: ROOM.x1, y: 1.5, z: ROOM.z0 }];
/** Each round brings distance and middle closer to the final pair. */
const ROUNDS = 30;

interface Seen { readonly right: number; readonly up: number; readonly near: number }

/** The height to aim at so that as much room is left above the picture as below it. */
function middleOf(corners: readonly Seen[], distance: number): number {
  let [low, high] = [-4, 4];
  for (let i = 0; i < ROUNDS; i++) {
    const middle = (low + high) / 2;
    const slopes = corners.map(({ up, near }) => (up - middle) / (distance - near));
    if (Math.max(...slopes) + Math.min(...slopes) > 0) low = middle;
    else high = middle;
  }
  return low;
}

type Shot = 'play' | 'overview';
/** 0 for a wide screen, 1 for a phone held upright. */
const tallness = (aspect: number): number => clamp((1.3 - aspect) / 0.6);

/** The nearest camera that still shows every corner. */
export function frameRoom(aspect: number, shot: Shot): Framing {
  const tall = tallness(aspect);
  const isOverview = shot === 'overview';
  const fov = mix(LANDSCAPE.fov, PORTRAIT.fov, tall);
  const pitch = isOverview ? OVERVIEW_PITCH : mix(LANDSCAPE.pitch, PORTRAIT.pitch, tall);
  const width = isOverview ? 1 : mix(1, PORTRAIT_WIDTH, tall);
  const half = Math.tan((fov / 2) * DEGREES);
  const up = { y: Math.cos(pitch), z: -Math.sin(pitch) };
  const corners = (isOverview ? OVERVIEW_CORNERS : CORNERS).map(({ x, y, z }): Seen => ({ right: (x * width) / aspect, up: y * up.y + z * up.z, near: y * -up.z + z * up.y }));
  let distance = 20;
  let middle = 0;
  for (let i = 0; i < ROUNDS; i++) {
    middle = middleOf(corners, distance);
    distance = Math.max(...corners.map((c) => Math.max(c.right, Math.abs(c.up - middle)) / half + c.near));
  }
  return { fov, pitch, distance, target: { y: middle * up.y, z: middle * up.z } };
}

const LAG = 2.2;
/** How fast the view rises to the overview and comes back. */
const RISE = 6;
/** Metres the picture jumps at the hardest hit, and how fast it calms down. */
const JOLT = 0.09;
const SETTLE = 5;
/** The view moves this share of the chef's way, so the room never leaves the screen by much. */
const SHARE = { x: 0.07, z: 0.05 };
/** On an upright screen it moves this much, so the chef at a wall still sees the wall. */
const PORTRAIT_SHARE = 0.18;

/** Whom the view follows. */
export interface Subject { readonly at: Point; readonly isOverview: boolean }

/** A fixed angle on the kitchen that leans softly towards the chef. */
export function createCamera() {
  const camera = new THREE.PerspectiveCamera(LANDSCAPE.fov, 1, 1, 60);
  let [play, overview] = [frameRoom(1, 'play'), frameRoom(1, 'overview')];
  let shareX: number = SHARE.x;
  let height = 0;
  const lean = { x: 0, z: 0 };
  let shake = 0;
  return {
    camera,
    kick(strength: number): void {
      shake = Math.max(shake, strength);
    },
    resize(aspect: number): void {
      [play, overview] = [frameRoom(aspect, 'play'), frameRoom(aspect, 'overview')];
      shareX = mix(SHARE.x, PORTRAIT_SHARE, tallness(aspect));
      camera.aspect = aspect;
      camera.fov = play.fov;
      camera.updateProjectionMatrix();
    },
    follow({ at, isOverview }: Subject, now: Moment): void {
      const share = follow(LAG, now);
      lean.x = mix(lean.x, isOverview ? 0 : at.x * shareX, share);
      lean.z = mix(lean.z, isOverview ? 0 : at.z * SHARE.z, share);
      shake = mix(shake, 0, follow(SETTLE, now));
      height = mix(height, isOverview ? 1 : 0, follow(RISE, now));
      const between = (of: (framing: Framing) => number): number => mix(of(play), of(overview), height);
      const [distance, pitch] = [between((f) => f.distance), between((f) => f.pitch)];
      const target = { y: between((f) => f.target.y), z: between((f) => f.target.z) };
      const jolt = Math.sin(now.time * 71) * JOLT * shake;
      const bounce = Math.sin(now.time * 53 + 1) * JOLT * shake;
      camera.position.set(lean.x + jolt, target.y + bounce + Math.sin(pitch) * distance, target.z + lean.z + Math.cos(pitch) * distance);
      camera.lookAt(lean.x + jolt, target.y + bounce, target.z + lean.z);
    },
  };
}
