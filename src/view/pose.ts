import type { GameState } from '../game/index.ts';

type Customer = GameState['customers'][number];
export type Pose = 'walk' | 'sit' | 'eat' | 'sick' | 'turned' | 'panic';

/** Which animation a customer plays. It follows from the state, so no animation flags are stored. */
export function poseOf(state: GameState, { kind, phase }: Customer): Pose {
  if (phase.is === 'turning') return 'sick';
  if (phase.is === 'leaving' && phase.because === 'ate') return 'eat';
  if (phase.is !== 'seated') return 'walk';
  if (kind === 'zombie') return 'turned';
  return state.customers.some((c) => c.phase.is === 'loose') ? 'panic' : 'sit';
}

/** Placeholder motion until the real clips exist: how far the body bobs and tilts, and how fast. */
export const MOTION: Readonly<Record<Pose, { readonly bob: number; readonly tilt: number; readonly speed: number }>> = {
  walk: { bob: 0.06, tilt: 0.05, speed: 14 },
  sit: { bob: 0, tilt: 0, speed: 0 },
  eat: { bob: 0.1, tilt: 0, speed: 20 },
  sick: { bob: 0, tilt: 0.12, speed: 30 },
  turned: { bob: 0.02, tilt: 0.15, speed: 3 },
  panic: { bob: 0.12, tilt: 0.1, speed: 25 },
};
