import { DOOR } from '../data/kitchen.ts';
import { RULES, STEP } from '../data/rules.ts';
import { menuOf } from './food.ts';
import { nightOf } from './night.ts';
import { pick } from './random.ts';
import type { Emit, Shift } from './types.ts';

/** Loose zombies burst through the door at the moments the night sets. */
export function updateHorde(shift: Shift, emit: Emit): void {
  const { horde, settings } = shift;
  const [at = Infinity, zombies = 0] = nightOf(shift.night).hordes[horde.wave] ?? [];
  if (settings.horde > 0 && shift.tick * STEP >= at * settings.shift) {
    horde.waiting = zombies + settings.horde - 1;
    horde.wave++;
    horde.next = RULES.horde.warning;
    emit({ type: 'hordeNear', at: DOOR });
  }
  if (horde.waiting === 0) return;
  horde.next -= STEP;
  if (horde.next <= 0) burstIn(shift, emit);
}

function burstIn(shift: Shift, emit: Emit): void {
  const wants = pick(shift, menuOf(shift));
  if (!wants) return;
  shift.horde.waiting--;
  shift.horde.next = RULES.horde.gap;
  shift.customers.push({ id: shift.nextId++, kind: 'zombie', wants, at: DOOR, phase: { is: 'loose', dazed: RULES.horde.roar } });
  emit({ type: 'burstIn', at: DOOR });
}
