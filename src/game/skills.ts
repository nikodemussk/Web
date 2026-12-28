import { RULES, STEP } from '../data/rules.ts';
import { SKILL_IDS, SKILL_POWER, SKILLS, type SkillId } from '../data/skills.ts';
import { distance } from './space.ts';
import type { Emit, GameState, Shift } from './types.ts';

/** Seconds until a skill can be used, or null when the player does not have it or never has to press it. */
export function waitFor({ skills, rest }: GameState, id: SkillId): number | null {
  return skills.includes(id) && SKILLS[id].rest !== null ? rest[id] : null;
}

export function useSkill(shift: Shift, id: SkillId | null, emit: Emit): void {
  for (const other of SKILL_IDS) shift.rest[other] = Math.max(0, shift.rest[other] - STEP);
  if (!id || waitFor(shift, id) !== 0) return;
  shift.rest[id] = SKILLS[id].rest ?? 0;
  if (id === 'dash') dash(shift, emit);
  if (id === 'squeak') squeak(shift, emit);
}

/** Nothing can bite a leaping chef. */
function dash({ chef }: Shift, emit: Emit): void {
  chef.leap = SKILL_POWER.dashSeconds;
  chef.safeFor = Math.max(chef.safeFor, RULES.leapGrace);
  emit({ type: 'leapt', at: chef.at });
}

function squeak({ chef, customers }: Shift, emit: Emit): void {
  for (const customer of customers) {
    if (customer.phase.is !== 'loose' || distance(customer.at, chef.at) > SKILL_POWER.squeakRange) continue;
    customer.phase = { is: 'loose', dazed: SKILL_POWER.squeakSeconds };
  }
  emit({ type: 'squeaked', at: chef.at });
}
