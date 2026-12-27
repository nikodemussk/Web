import type { Object3D } from 'three';
import { RULES } from '../data/rules.ts';
import type { GameState } from '../game/index.ts';
import { angleTo, clamp, follow, mix, STRIDE, type Moment } from './motion.ts';
import type { Rig } from './rig.ts';

export const CHEF_JOINTS = [
  'all', 'hip', 'body', 'apron', 'head', 'hat', 'brows', 'rat', 'ratBody', 'ratHead', 'ratTail',
  'legUpperA', 'legUpperB', 'legLowerA', 'legLowerB', 'armUpperA', 'armUpperB', 'armLowerA', 'armLowerB', 'handA', 'handB',
  'eyeA', 'eyeB', 'lidA', 'lidB', 'ratLidA', 'ratLidB', 'ratArmA', 'ratArmB', 'ratPawA', 'ratPawB', 'tuftA', 'tuftB',
] as const;
export type ChefRig = Rig<(typeof CHEF_JOINTS)[number]>;

/** The head and hat are larger than life, so the rat reads from the game camera. */
export const HEAD_SIZE = 1.34;

/** How hard the rat pulls, seen from the chef. Both run from -1 to 1. */
interface Pull { readonly right: number; readonly ahead: number }

/** What the body is doing in this frame. */
export interface Gait {
  readonly pace: number;
  readonly phase: number;
  /** 1 right after the button was pressed, then back to 0. */
  readonly yank: number;
  readonly pull: Pull;
  readonly holding: boolean;
  readonly wobble: number;
}

const SPEED_LIMIT = RULES.chefSpeed * 0.9;

/** The rat lets go when the chef slows down against the way he faces. */
function isPulled({ prev, next }: { prev: GameState; next: GameState }): boolean {
  const { velocity, facing } = next.chef;
  const gain = (velocity.x - prev.chef.velocity.x) * facing.x + (velocity.z - prev.chef.velocity.z) * facing.z;
  return Math.hypot(velocity.x, velocity.z) > 0.15 && (gain > 0.004 || Math.hypot(velocity.x, velocity.z) > SPEED_LIMIT);
}

/** Remembers what the state does not say: how far the legs and the turn have got. */
export function createGait(root: Object3D) {
  let [pace, phase, yank, pressed] = [0, 0, 0, false];
  const pull = { right: 0, ahead: 0 };
  return (frame: { prev: GameState; next: GameState }, now: Moment): Gait => {
    const { velocity, facing, pressing } = frame.next.chef;
    const speed = Math.hypot(velocity.x, velocity.z);
    pace = mix(pace, clamp(speed / RULES.chefSpeed), follow(14, now));
    phase += speed * now.seconds * STRIDE * 0.75;
    yank = pressing && !pressed ? 1 : Math.max(0, yank - now.seconds * 3);
    pressed = pressing;
    const heading = speed > 0.3 ? Math.atan2(velocity.x, velocity.z) : Math.atan2(facing.x, facing.z);
    root.rotation.y += angleTo(root.rotation.y, heading) * follow(12, now);
    const side = angleTo(root.rotation.y, Math.atan2(facing.x, facing.z));
    const grip = isPulled(frame) ? 1 : 0;
    pull.right = mix(pull.right, Math.sin(side) * grip, follow(16, now));
    pull.ahead = mix(pull.ahead, Math.cos(side) * grip, follow(16, now));
    return {
      pace, phase, pull, yank: Math.sin(yank * Math.PI), wobble: frame.next.settings.wobble / 100,
      holding: frame.next.foods.some((food) => food.place.in === 'hand'),
    };
  };
}
