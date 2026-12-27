import type { Object3D } from 'three';
import type { Point } from '../data/kitchen.ts';

/** `time` runs with the game and stands still in a pause. `seconds` is how much of it passed since the last frame. */
export interface Moment { readonly time: number; readonly seconds: number }
type Turn = readonly [x: number, y: number, z: number];

export const mix = (from: number, to: number, share: number): number => from + (to - from) * share;
export const clamp = (value: number, low = 0, high = 1): number => Math.min(high, Math.max(low, value));
export const between = (from: Point, to: Point, share: number): Point => ({ x: mix(from.x, to.x, share), z: mix(from.z, to.z, share) });

/** How far to move towards a goal in this frame, the same at every frame rate. */
export const follow = (rate: number, { seconds }: Moment): number => 1 - Math.exp(-rate * seconds);

/** The short way round from one angle to another. */
export const angleTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Turns a joint part of the way, so one pose flows into the next. */
export function turn({ rotation }: Object3D, goal: Turn, share: number): void {
  rotation.set(mix(rotation.x, goal[0], share), mix(rotation.y, goal[1], share), mix(rotation.z, goal[2], share));
}

const BLINK_SECONDS = 0.13;
/** `offset` keeps two people from blinking together. */
export const blinks = (time: number, offset: number): boolean => (time + offset) % 3.9 < BLINK_SECONDS;

/** Metres walked become steps: the legs swing as fast as the body moves. */
export const STRIDE = 4.4;
