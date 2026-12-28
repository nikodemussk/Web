import type { SkillId } from '../data/skills.ts';
import type { Input } from '../game/index.ts';

const KEYS: Readonly<Record<string, { readonly x?: number; readonly z?: number; readonly action?: true }>> = {
  ArrowLeft: { x: -1 }, KeyA: { x: -1 }, ArrowRight: { x: 1 }, KeyD: { x: 1 },
  ArrowUp: { z: -1 }, KeyW: { z: -1 }, ArrowDown: { z: 1 }, KeyS: { z: 1 },
  Space: { action: true }, KeyE: { action: true },
};
const SKILL_KEYS: Readonly<Record<string, SkillId>> = { ShiftLeft: 'dash', ShiftRight: 'dash', KeyQ: 'squeak' };
const STICK_PIXELS = 60;
const unit = (v: number): number => Math.max(-1, Math.min(1, v));

interface Steering {
  /** The pause key. */
  readonly pause: () => void;
  /** Whether touching the picture steers the chef now. */
  readonly isOn: () => boolean;
}
interface Taps { readonly act: () => void; readonly pause: () => void; readonly use: (skill: SkillId) => void }

function createKeyboard({ act, pause, use }: Taps): () => Omit<Input, 'skill'> {
  const down = new Set<string>();
  addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && !e.repeat) pause();
    const skill = SKILL_KEYS[e.code];
    if (skill && !e.repeat) use(skill);
    if (e.target instanceof HTMLInputElement || !KEYS[e.code]) return;
    if (!(e.target instanceof HTMLButtonElement)) e.preventDefault(); // arrows and Space must not scroll
    down.add(e.code);
    if (KEYS[e.code]?.action && !e.repeat) act();
  });
  addEventListener('keyup', (e) => down.delete(e.code));
  addEventListener('blur', () => down.clear());
  return () => {
    const held = [...down].flatMap((code) => KEYS[code] ?? []);
    const sum = (axis: 'x' | 'z'): number => held.reduce((n, key) => n + (key[axis] ?? 0), 0);
    return { x: sum('x'), z: sum('z'), action: held.some((key) => key.action) };
  };
}

/** Drag on the left half of `surface` to steer, tap the right half to act. */
function createTouch(surface: HTMLElement, { tap, isOn }: { tap: () => void; isOn: () => boolean }): () => { x: number; z: number } {
  let stick: { id: number; x0: number; y0: number; x: number; z: number } | null = null;
  surface.addEventListener('pointerdown', (e) => {
    if (!isOn()) return;
    if (e.clientX > innerWidth / 2) tap();
    else stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, z: 0 };
  });
  addEventListener('pointermove', (e) => {
    if (stick?.id !== e.pointerId) return;
    stick.x = (e.clientX - stick.x0) / STICK_PIXELS;
    stick.z = (e.clientY - stick.y0) / STICK_PIXELS;
  });
  const release = (e: PointerEvent): void => {
    if (stick?.id === e.pointerId) stick = null;
  };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  return () => stick ?? { x: 0, z: 0 };
}

interface PlayerInput {
  /** What is pressed now. Call it once per step. */
  readonly sample: () => Input;
  /** For the skill buttons on the screen. */
  readonly use: (skill: SkillId) => void;
}

export function createInput(surface: HTMLElement, { pause, isOn }: Steering): PlayerInput {
  /** Keeps a tap that began and ended between two steps. */
  let tapped = false;
  let skill: SkillId | null = null;
  const act = (): void => void (tapped = true);
  const use = (wanted: SkillId): void => void (skill = wanted);
  const keyboard = createKeyboard({ act, pause, use });
  const touch = createTouch(surface, { tap: act, isOn });
  return {
    use,
    sample() {
      const keys = keyboard();
      const stick = touch();
      const pressed = { x: unit(keys.x + stick.x), z: unit(keys.z + stick.z), action: tapped || keys.action, skill };
      [tapped, skill] = [false, null];
      return pressed;
    },
  };
}
