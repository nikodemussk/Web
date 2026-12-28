import type { Aim, HandMove } from '../session/index.ts';

const STEPS: Readonly<Record<string, HandMove>> = {
  ArrowLeft: { do: 'step', by: { col: -1, row: 0 } }, KeyA: { do: 'step', by: { col: -1, row: 0 } },
  ArrowRight: { do: 'step', by: { col: 1, row: 0 } }, KeyD: { do: 'step', by: { col: 1, row: 0 } },
  ArrowUp: { do: 'step', by: { col: 0, row: -1 } }, KeyW: { do: 'step', by: { col: 0, row: -1 } },
  ArrowDown: { do: 'step', by: { col: 0, row: 1 } }, KeyS: { do: 'step', by: { col: 0, row: 1 } },
  Escape: { do: 'cancel' },
};
const USE = new Set(['Space', 'Enter', 'KeyE']);

interface Hands {
  readonly aim: (pixel: { readonly x: number; readonly y: number }) => Aim;
  readonly move: (move: HandMove) => void;
}

/** Rearranging the kitchen by mouse, finger or keyboard. */
export function createHandInput(surface: HTMLElement, { aim, move }: Hands): void {
  const aimAt = (e: PointerEvent): Aim => aim({ x: e.clientX, y: e.clientY });
  surface.addEventListener('pointerdown', (e) => {
    if (e.isPrimary) move({ do: 'press', aim: aimAt(e) });
  });
  addEventListener('pointermove', (e) => {
    if (e.isPrimary && e.buttons > 0) move({ do: 'drag', aim: aimAt(e) });
  });
  addEventListener('pointerup', (e) => {
    if (e.isPrimary) move({ do: 'release' });
  });
  addEventListener('pointercancel', () => move({ do: 'cancel' }));
  addEventListener('keydown', (e) => {
    const step = STEPS[e.code];
    if (step) move(step);
    else if (USE.has(e.code) && !e.repeat && !(e.target instanceof HTMLButtonElement)) move({ do: 'use' });
  });
}
