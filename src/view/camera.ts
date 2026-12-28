import * as THREE from 'three';
import { ROOM, type Point } from '../data/kitchen.ts';
import { clamp, follow, mix, type Moment } from './motion.ts';

interface Framing { readonly fov: number; readonly pitch: number; readonly distance: number; readonly target: { readonly y: number; readonly z: number } }

const DEGREES = Math.PI / 180;
/** Tall screens look more from above, because they have height to spare and width to save. */
const LANDSCAPE = { fov: 30, pitch: 47 * DEGREES };
const PORTRAIT = { fov: 30, pitch: 57 * DEGREES };

/** What must stay on screen: every station, the front of the floor, and the orders above the guests. */
const CORNERS = [ROOM.x0, ROOM.x1].flatMap((x) => [
  { x: x * 0.84, y: 0, z: ROOM.z1 - 0.1 }, { x, y: 0.95, z: 1.9 }, { x, y: 0, z: ROOM.z0 }, { x: x * 0.8, y: 2.75, z: ROOM.z0 + 0.4 },
]);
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

/** The nearest camera that still shows every corner. */
export function frameRoom(aspect: number): Framing {
  const tall = clamp((1.3 - aspect) / 0.6);
  const fov = mix(LANDSCAPE.fov, PORTRAIT.fov, tall);
  const pitch = mix(LANDSCAPE.pitch, PORTRAIT.pitch, tall);
  const half = Math.tan((fov / 2) * DEGREES);
  const up = { y: Math.cos(pitch), z: -Math.sin(pitch) };
  const corners = CORNERS.map(({ x, y, z }): Seen => ({ right: Math.abs(x) / aspect, up: y * up.y + z * up.z, near: y * -up.z + z * up.y }));
  let distance = 20;
  let middle = 0;
  for (let i = 0; i < ROUNDS; i++) {
    middle = middleOf(corners, distance);
    distance = Math.max(...corners.map((c) => Math.max(c.right, Math.abs(c.up - middle)) / half + c.near));
  }
  return { fov, pitch, distance, target: { y: middle * up.y, z: middle * up.z } };
}

const LAG = 2.2;
/** Metres the picture jumps at the hardest hit, and how fast it calms down. */
const JOLT = 0.09;
const SETTLE = 5;
/** The view moves this share of the chef's way, so the room never leaves the screen by much. */
const SHARE = { x: 0.07, z: 0.05 };

/** Whom the view follows. */
export interface Subject { readonly at: Point }

/** A fixed angle on the kitchen that leans softly towards the chef. */
export function createCamera() {
  const camera = new THREE.PerspectiveCamera(LANDSCAPE.fov, 1, 1, 60);
  let framing = frameRoom(1);
  const lean = { x: 0, z: 0 };
  let shake = 0;
  return {
    camera,
    kick(strength: number): void {
      shake = Math.max(shake, strength);
    },
    resize(aspect: number): void {
      framing = frameRoom(aspect);
      camera.aspect = aspect;
      camera.fov = framing.fov;
      camera.updateProjectionMatrix();
    },
    follow({ at }: Subject, now: Moment): void {
      const share = follow(LAG, now);
      lean.x = mix(lean.x, at.x * SHARE.x, share);
      lean.z = mix(lean.z, at.z * SHARE.z, share);
      shake = mix(shake, 0, follow(SETTLE, now));
      const { distance, pitch, target } = framing;
      const jolt = Math.sin(now.time * 71) * JOLT * shake;
      const bounce = Math.sin(now.time * 53 + 1) * JOLT * shake;
      camera.position.set(lean.x + jolt, target.y + bounce + Math.sin(pitch) * distance, target.z + lean.z + Math.cos(pitch) * distance);
      camera.lookAt(lean.x + jolt, target.y + bounce, target.z + lean.z);
    },
  };
}
