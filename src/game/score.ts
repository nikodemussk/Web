import type { GameEvent, Result, Score } from './types.ts';

/** The only place that changes coins, reputation, lives and the counters. */
export function keepScore(score: Score, event: GameEvent): void {
  switch (event.type) {
    case 'fed':
      score.fed++;
      score.coins += event.coins;
      break;
    case 'sickened':
    case 'stormedOut':
      score.reputation--;
      break;
    case 'turned':
      score.turned++;
      break;
    case 'bitten':
      score.bites++;
      if (event.victim === 'chef') score.lives--;
      break;
    default: // the other events do not count
  }
}

export function resultOf(score: Score, timeUp: boolean): Result | null {
  if (score.lives <= 0) return 'eaten';
  if (score.reputation <= 0) return 'closed';
  return timeUp ? 'survived' : null;
}
