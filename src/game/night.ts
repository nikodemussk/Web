import { PRESETS, SLIDERS, type Settings } from '../data/difficulty.ts';
import { NIGHTS } from '../data/nights.ts';
import { SKILL_IDS, SKILL_POWER, SKILLS, type SkillId } from '../data/skills.ts';
import { arrange, type Layout, type Spots } from './layout.ts';

/** What a shift starts with. `settings` is what the player chose. */
export interface Setup {
  readonly settings: Settings;
  /** 0 is the first night. */
  readonly night: number;
  readonly layout: Layout;
  readonly skills: readonly SkillId[];
}

const [FIRST] = NIGHTS;
export function nightOf(night: number): (typeof NIGHTS)[number] {
  const found = NIGHTS[night] ?? FIRST;
  if (!found) throw new Error('src/data/nights.ts has no nights');
  return found;
}

/** The settings of the player, bent by the night and by passive skills. */
export function bend(settings: Settings, { night, skills }: Pick<Setup, 'night' | 'skills'>): Settings {
  const { calm, zombies } = nightOf(night);
  return {
    ...settings,
    spawn: settings.spawn * calm,
    zombie: Math.min(SLIDERS.zombie.max, settings.zombie * zombies),
    burn: settings.burn * (skills.includes('steady') ? SKILL_POWER.burn : 1),
    lives: settings.lives + (skills.includes('tough') ? SKILL_POWER.lives : 0),
  };
}

export const skillsAfter = (won: number): readonly SkillId[] => SKILL_IDS.filter((id) => SKILLS[id].after <= won);

/** Everything won so far, ready for one night. */
export const setUp = ({ won, spots, ...rest }: { settings: Settings; night: number; won: number; spots: Spots }): Setup =>
  ({ ...rest, layout: arrange(won, spots), skills: skillsAfter(won) });

const ROUND_TO = 10;
/** Coins for one, two and three stars. A longer shift or more customers raise the bar. */
export function goalsOf(night: number, { shift, spawn }: Settings): readonly number[] {
  const { Normal } = PRESETS;
  const share = (shift / Normal.shift) * (Normal.spawn / spawn);
  return nightOf(night).stars.map((coins) => Math.round((coins * share) / ROUND_TO) * ROUND_TO);
}

