import type { GameEvent } from '../game/index.ts';

/** Milliseconds the world stands still after a big hit, so that it lands. */
const HOLD: Readonly<Partial<Record<GameEvent['type'], number>>> = { bitten: 170, calmed: 80, staggered: 70, sickened: 110, brokeLoose: 90 };

export const holdFor = (events: readonly GameEvent[]): number => Math.max(0, ...events.map(({ type }) => HOLD[type] ?? 0));

/** Share of the newest frame in the average. */
const NEWEST = 0.05;

/** Counts pictures a second, smoothed. */
export function createMeter(): (frameMs: number) => number {
  let average = 1000 / 60;
  return (frameMs) => {
    average += (frameMs - average) * NEWEST;
    return Math.round(1000 / Math.max(1, average));
  };
}
