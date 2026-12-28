import { INVENTORY, ITEMS } from '../data/items.ts';
import { NIGHTS } from '../data/nights.ts';
import { SKILL_IDS, SKILLS } from '../data/skills.ts';

/** The best the player did in one night. */
export interface NightRecord { readonly stars: number; readonly coins: number }

/** Nights won in a row from the first one on. Everything that is unlocked follows from this number. */
export function wonNights(records: readonly NightRecord[]): number {
  const firstOpen = records.findIndex(({ stars }) => stars === 0);
  return firstOpen < 0 ? records.length : firstOpen;
}

export const isOpenNight = (records: readonly NightRecord[], night: number): boolean =>
  Number.isInteger(night) && night >= 0 && night < NIGHTS.length && night <= wonNights(records);

/** The night to play next: the first one without a star, or the last of all. */
export const nextNight = (records: readonly NightRecord[]): number => Math.min(NIGHTS.length - 1, wonNights(records));

/** Keeps the better coins and the better stars of a night. */
export function withRecord(records: readonly NightRecord[], night: number, { stars, coins }: NightRecord): readonly NightRecord[] {
  const old = records[night] ?? { stars: 0, coins: 0 };
  const better = { stars: Math.max(old.stars, stars), coins: Math.max(old.coins, coins) };
  return Array.from({ length: Math.max(records.length, night + 1) }, (_, i) => (i === night ? better : (records[i] ?? { stars: 0, coins: 0 })));
}

export interface News { readonly label: string; readonly text: string; readonly kind: 'item' | 'skill' }
/** What the player gets after exactly this many won nights. */
export function newsAfter(won: number): readonly News[] {
  const items = INVENTORY.filter(({ after }) => after === won).map(({ item }): News => {
    const { label, text } = ITEMS[item];
    return { label, text, kind: 'item' };
  });
  const skills = SKILL_IDS.filter((id) => SKILLS[id].after === won).map((id): News => {
    const { label, text } = SKILLS[id];
    return { label, text, kind: 'skill' };
  });
  return [...items, ...skills];
}
