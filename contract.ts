import { BOTS } from './src/bot/index.ts';
import { PRESETS, type PresetName } from './src/data/difficulty.ts';
import { startShift, step } from './src/game/index.ts';

export type { GameState } from './src/game/index.ts';

export interface ShiftReport {
  result: string;
  coins: number;
  fed: number;
  turned: number;
  bites: number;
  ticks: number;
  hash: string;
}

export function playShift(seed: number, preset: PresetName, bot: keyof typeof BOTS): ShiftReport {
  let state = startShift(seed, PRESETS[preset]);
  let hash = 0x811c9dc5;
  const mix = (value: unknown): void => {
    for (const char of JSON.stringify(value)) hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193);
  };
  while (!state.result) {
    const next = step(state, BOTS[bot](state));
    next.events.forEach(mix);
    state = next.state;
  }
  mix(state);
  const { coins, fed, turned, bites } = state.score;
  return { result: state.result, coins, fed, turned, bites, ticks: state.tick, hash: (hash >>> 0).toString(16) };
}
