import { RULES } from '../data/rules.ts';
import type { GameEvent, Result, Score } from './types.ts';

/** What coins are multiplied by after this many meals in a row. */
export const multiplierOf = (streak: number): number =>
  Math.min(RULES.streak.most, 1 + Math.floor(streak / RULES.streak.every));

/** The only place that changes coins, reputation, lives and the counters. */
export function keepScore(score: Score, event: GameEvent): void {
  switch (event.type) {
    case 'fed':
    case 'calmed':
      if (event.type === 'fed') score.fed++;
      score.coins += event.coins;
      score.streak = event.streak;
      score.bestStreak = Math.max(score.bestStreak, event.streak);
      break;
    case 'sickened':
    case 'stormedOut':
      score.reputation--;
      score.streak = 0;
      break;
    case 'turned':
      score.turned++;
      break;
    case 'bitten':
      score.bites++;
      score.streak = 0;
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
