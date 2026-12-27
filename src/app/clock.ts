import { STEPS_PER_SECOND } from '../data/rules.ts';

const STEP_MS = 1000 / STEPS_PER_SECOND;
/** After a long stall the game slows down instead of racing to catch up. */
const MAX_STEPS = 5;

/** Turns uneven frame times into whole fixed steps, plus how far the next step has come (0..1). */
export function createClock(): (frameMs: number) => { steps: number; alpha: number } {
  let owed = 0;
  return (frameMs) => {
    owed = Math.min(owed + frameMs, STEP_MS * MAX_STEPS);
    const steps = Math.floor(owed / STEP_MS + 1e-9);
    owed = Math.max(0, owed - steps * STEP_MS);
    return { steps, alpha: owed / STEP_MS };
  };
}
