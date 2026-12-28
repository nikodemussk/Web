import type { Aim, HandMove } from '../session/index.ts';

interface Hands {
  readonly aim: (pixel: { readonly x: number; readonly y: number }) => Aim;
  readonly move: (move: HandMove) => void;
}

/** Points at things in the kitchen with a mouse or a finger. */
export function createHandInput(surface: HTMLElement, { aim, move }: Hands): void {
  const aimAt = (e: PointerEvent): Aim => aim({ x: e.clientX, y: e.clientY });
  surface.addEventListener('pointerdown', (e) => {
    if (e.isPrimary) move({ do: 'press', aim: aimAt(e) });
  });
  surface.addEventListener('pointerup', (e) => {
    if (e.isPrimary) move({ do: 'release', aim: aimAt(e) });
  });
}
