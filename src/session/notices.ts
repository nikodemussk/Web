import type { GameEvent, Quality } from '../game/index.ts';

type EventOf<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;
type Reason = EventOf<'refused'>['reason'];
type Victim = EventOf<'bitten'>['victim'];

const REFUSED: Readonly<Record<Reason, string>> = {
  raw: 'That is raw. Cook it first.',
  'wrong dish': 'Wrong dish. Check the order above their head.',
  'too fresh': 'Too fresh. Zombies want it burnt, rotten or poisonous.',
};
const BITTEN: Readonly<Record<Victim, string>> = {
  chef: 'You got bitten. One life gone.',
  human: 'A guest got bitten. They are turning.',
};
const SPOILED: Readonly<Record<Quality, string | null>> = {
  raw: null,
  good: null,
  poisonous: null,
  burnt: 'Burnt. A zombie will love it.',
  rotten: 'Something went rotten. Feed it to a zombie.',
};

/** A line that helps the player understand what just happened, or null when the picture says enough. */
export function noticeFor(event: GameEvent): string | null {
  switch (event.type) {
    case 'refused': return REFUSED[event.reason];
    case 'bitten': return BITTEN[event.victim];
    case 'spoiled': return SPOILED[event.quality];
    case 'prepared': return event.quality === 'poisonous' ? 'Poisonous mushroom. Zombies only.' : null;
    case 'sickened': return 'You poisoned a human. They are turning.';
    case 'stormedOut': return 'A human got tired of waiting and left.';
    case 'brokeLoose': return 'A zombie broke loose. Hand it bad food, or drop some on the floor.';
    case 'calmed': return 'The zombie is happy again.';
    default: return null;
  }
}
