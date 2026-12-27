import type { GameState } from '../game/index.ts';

type Customer = GameState['customers'][number];
export type Pose = 'walk' | 'sit' | 'eat' | 'sick' | 'panic' | 'shamble' | 'turned' | 'hunt';

/** How someone goes from place to place in peace. */
export const walkOf = (kind: Customer['kind']): Pose => (kind === 'zombie' ? 'shamble' : 'walk');

/** Which animation a customer plays. It follows from the state, so no animation flags are stored. */
export function poseOf(state: GameState, { kind, phase }: Customer): Pose {
  switch (phase.is) {
    case 'turning': return 'sick';
    case 'loose': return 'hunt';
    case 'leaving': return phase.because === 'ate' ? 'eat' : walkOf(kind);
    case 'arriving': return walkOf(kind);
    case 'seated': return kind === 'zombie' ? 'turned' : isAnyoneLoose(state) ? 'panic' : 'sit';
  }
}

const isAnyoneLoose = ({ customers }: GameState): boolean => customers.some((c) => c.phase.is === 'loose');

/** Angles in radians. Negative x swings an arm forward and up. */
interface Stance {
  readonly arm: { readonly lift: number; readonly out: number; readonly bend: number; readonly inward: number; readonly wrist: number };
  readonly lean: number;
  readonly nod: number;
  /** How much and how fast the arms and head shake. */
  readonly shake: { readonly by: number; readonly speed: number };
  readonly legs: 'stool' | 'floor';
  readonly face: 'calm' | 'open' | 'sick' | 'chewing';
  /** Upper lids: 0 half closed, positive is more closed. */
  readonly lids: number;
  readonly brows: { readonly up: number; readonly tilt: number };
}

export const STANCES: Readonly<Record<Pose, Stance>> = {
  walk: {
    arm: { lift: -0.08, out: 0.12, bend: -0.4, inward: 0, wrist: 0 }, lean: 0.06, nod: 0, shake: { by: 0.02, speed: 1.6 },
    legs: 'floor', face: 'calm', lids: -0.62, brows: { up: 0, tilt: 0 },
  },
  sit: {
    arm: { lift: -0.5, out: 0.1, bend: -1.25, inward: 0.35, wrist: 0 }, lean: 0.05, nod: 0.02, shake: { by: 0.03, speed: 1.6 },
    legs: 'stool', face: 'calm', lids: -0.62, brows: { up: 0, tilt: 0 },
  },
  eat: {
    arm: { lift: -0.82, out: -0.06, bend: -1.72, inward: 0.42, wrist: 0 }, lean: 0.03, nod: 0.05, shake: { by: 0.04, speed: 13 },
    legs: 'floor', face: 'chewing', lids: -0.5, brows: { up: 0.006, tilt: 0 },
  },
  sick: {
    arm: { lift: -0.32, out: 0.02, bend: -1.12, inward: 0.75, wrist: 0 }, lean: 0.34, nod: 0.35, shake: { by: 0.07, speed: 17 },
    legs: 'stool', face: 'sick', lids: 0.1, brows: { up: 0.002, tilt: -0.45 },
  },
  panic: {
    arm: { lift: -2.1, out: 0.55, bend: -0.75, inward: -0.25, wrist: -0.5 }, lean: -0.1, nod: -0.1, shake: { by: 0.16, speed: 19 },
    legs: 'stool', face: 'open', lids: -1, brows: { up: 0.011, tilt: -0.35 },
  },
  shamble: {
    arm: { lift: -0.12, out: 0.14, bend: -0.35, inward: 0, wrist: 0.2 }, lean: 0.16, nod: -0.05, shake: { by: 0.05, speed: 1.7 },
    legs: 'floor', face: 'open', lids: -0.35, brows: { up: -0.006, tilt: 0.38 },
  },
  turned: {
    arm: { lift: -1.25, out: 0.42, bend: -0.75, inward: 0.1, wrist: -0.5 }, lean: 0.14, nod: 0.02, shake: { by: 0.07, speed: 2.2 },
    legs: 'stool', face: 'open', lids: -0.35, brows: { up: -0.006, tilt: 0.38 },
  },
  hunt: {
    arm: { lift: -2.05, out: 0.3, bend: -0.45, inward: 0.1, wrist: -0.6 }, lean: 0.2, nod: -0.2, shake: { by: 0.12, speed: 3.1 },
    legs: 'floor', face: 'open', lids: -0.8, brows: { up: -0.006, tilt: 0.45 },
  },
};

/** Whether someone sits on a stool with the counter in front. */
export const isAtTable = (pose: Pose): boolean => STANCES[pose].legs === 'stool';
