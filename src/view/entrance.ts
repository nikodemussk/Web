import { DOOR, type Point } from '../data/kitchen.ts';
import { RULES } from '../data/rules.ts';

/** The way through the door in metres: straight on for the first part, then round the corner and out of sight. */
const WAY_OUT = { straight: 0.75, corner: 1.1 };
export const BEHIND_DOOR = WAY_OUT.straight + WAY_OUT.corner;
const HURRY = 1.35;

/** The place `behind` metres further out than `at`, which is in the doorway. */
export const outside = (at: Point, behind: number): Point =>
  ({ x: at.x + Math.max(0, behind - WAY_OUT.straight), z: at.z - Math.min(WAY_OUT.straight, behind) });

/**
 * Where to show someone who comes in. The rules begin in the doorway, but people must come from out of sight.
 * So they run late, walk faster than the rules say, and are on time soon after the rules have them seated.
 */
export function createEntrance(isArriving: boolean): (at: Point, seconds: number) => { readonly at: Point; readonly isLate: boolean } {
  let behind = isArriving ? BEHIND_DOOR : 0;
  let late: Point | null = isArriving ? DOOR : null;
  return (at, seconds) => {
    if (!late) return { at, isLate: false };
    const reach = seconds * RULES.walkSpeed * HURRY;
    if (behind > 0) {
      behind = Math.max(0, behind - reach);
      return { at: outside(DOOR, behind), isLate: true };
    }
    const [x, z] = [at.x - late.x, at.z - late.z];
    const left = Math.hypot(x, z);
    late = left <= reach ? null : { x: late.x + (x / left) * reach, z: late.z + (z / left) * reach };
    return { at: late ?? at, isLate: late !== null };
  };
}
