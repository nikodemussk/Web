import { idsOf } from './ids.ts';

interface Skill {
  readonly label: string;
  readonly text: string;
  /** Nights that must be won first. */
  readonly after: number;
  /** Seconds before it can be used again. Null for a skill that always works. */
  readonly rest: number | null;
}

export const SKILLS = {
  dash: { label: 'Yank', text: 'Pull hard and the chef leaps forward.', after: 2, rest: 1.6 },
  squeak: { label: 'Squeak', text: 'Stuns every loose zombie nearby.', after: 5, rest: 18 },
  steady: { label: 'Steady hands', text: 'Food takes 60% longer to burn.', after: 8, rest: null },
  tough: { label: 'Thick skin', text: 'One more life.', after: 9, rest: null },
} as const satisfies Record<string, Skill>;

export type SkillId = keyof typeof SKILLS;
export const SKILL_IDS = idsOf(SKILLS);
/** What the skills do, where it is a number. Metres, seconds and factors. */
export const SKILL_POWER = { dashSpeed: 15, dashSeconds: 0.16, squeakRange: 3.2, squeakSeconds: 3.5, burn: 1.6, lives: 1 } as const;
