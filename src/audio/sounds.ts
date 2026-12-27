import type { GameEvent } from '../game/index.ts';

export interface Sound { readonly wave: OscillatorType; readonly from: number; readonly to: number; readonly seconds: number; readonly volume: number }

/** One sound per event. The compiler asks for a row when the game gains a new event. */
export const SOUNDS: Readonly<Record<GameEvent['type'], Sound>> = {
  grabbed: { wave: 'square', from: 520, to: 700, seconds: 0.08, volume: 0.05 },
  placed: { wave: 'square', from: 300, to: 200, seconds: 0.08, volume: 0.05 },
  dropped: { wave: 'square', from: 220, to: 120, seconds: 0.12, volume: 0.06 },
  binned: { wave: 'triangle', from: 260, to: 90, seconds: 0.15, volume: 0.08 },
  chopped: { wave: 'sawtooth', from: 180, to: 90, seconds: 0.06, volume: 0.08 },
  prepared: { wave: 'sine', from: 880, to: 1320, seconds: 0.2, volume: 0.1 },
  spoiled: { wave: 'sawtooth', from: 160, to: 70, seconds: 0.3, volume: 0.05 },
  arrived: { wave: 'sine', from: 990, to: 740, seconds: 0.25, volume: 0.05 },
  sickened: { wave: 'sawtooth', from: 200, to: 110, seconds: 0.35, volume: 0.1 },
  calmed: { wave: 'triangle', from: 220, to: 330, seconds: 0.3, volume: 0.1 },
  turned: { wave: 'sawtooth', from: 110, to: 70, seconds: 0.5, volume: 0.12 },
  stormedOut: { wave: 'square', from: 330, to: 165, seconds: 0.3, volume: 0.06 },
  brokeLoose: { wave: 'sawtooth', from: 90, to: 180, seconds: 0.6, volume: 0.14 },
  fed: { wave: 'triangle', from: 660, to: 990, seconds: 0.25, volume: 0.12 },
  refused: { wave: 'square', from: 240, to: 180, seconds: 0.15, volume: 0.06 },
  bitten: { wave: 'square', from: 90, to: 40, seconds: 0.35, volume: 0.16 },
  ended: { wave: 'triangle', from: 440, to: 110, seconds: 1, volume: 0.12 },
};
