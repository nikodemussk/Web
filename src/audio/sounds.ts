import type { GameEvent } from '../game/index.ts';

interface Shape { readonly seconds: number; readonly volume: number }
/** One layer of a sound. `voice` is a throat: a buzz with a moving vowel. */
export type Layer = Shape & (
  | { readonly source: 'tone'; readonly wave: OscillatorType; readonly from: number; readonly to: number }
  | { readonly source: 'noise'; readonly filter: BiquadFilterType; readonly hz: number }
  | { readonly source: 'voice'; readonly hz: number; readonly vowels: readonly [number, number, number] }
);

const tone = (wave: OscillatorType, [from, to]: readonly [number, number], shape: Shape): Layer =>
  ({ source: 'tone', wave, from, to, ...shape });
const noise = (filter: BiquadFilterType, hz: number, shape: Shape): Layer => ({ source: 'noise', filter, hz, ...shape });
const voice = (hz: number, vowels: readonly [number, number, number], shape: Shape): Layer =>
  ({ source: 'voice', hz, vowels, ...shape });

const CHOMP = noise('lowpass', 600, { seconds: 0.09, volume: 0.6 });
/** Rises with the streak, see `soundOf`. */
const CHING = [tone('triangle', [660, 660], { seconds: 0.12, volume: 0.16 }), tone('triangle', [990, 990], { seconds: 0.4, volume: 0.13 })];
const MOAN = voice(74, [320, 720, 260], { seconds: 1.5, volume: 0.4 });

/** The layers of each event. The compiler asks for a row when the game gains a new event. */
const SOUNDS: Readonly<Record<GameEvent['type'], readonly Layer[]>> = {
  grabbed: [noise('bandpass', 900, { seconds: 0.1, volume: 0.35 }), tone('triangle', [520, 700], { seconds: 0.08, volume: 0.06 })],
  placed: [noise('lowpass', 420, { seconds: 0.12, volume: 0.6 })],
  lifted: [noise('bandpass', 420, { seconds: 0.16, volume: 0.6 }), voice(120, [420, 900, 380], { seconds: 0.28, volume: 0.3 })],
  setDown: [noise('lowpass', 210, { seconds: 0.26, volume: 1 }), noise('bandpass', 1500, { seconds: 0.12, volume: 0.25 })],
  thrown: [noise('bandpass', 1300, { seconds: 0.22, volume: 0.5 }), tone('sine', [380, 760], { seconds: 0.18, volume: 0.06 })],
  landed: [noise('lowpass', 500, { seconds: 0.14, volume: 0.9 }), noise('bandpass', 1500, { seconds: 0.09, volume: 0.3 })],
  staggered: [tone('triangle', [420, 130], { seconds: 0.22, volume: 0.4 }), noise('lowpass', 700, { seconds: 0.1, volume: 0.9 })],
  hordeNear: [noise('lowpass', 130, { seconds: 0.5, volume: 1 }), voice(58, [280, 640, 240], { seconds: 2.4, volume: 0.6 }), tone('sawtooth', [220, 233], { seconds: 1.2, volume: 0.06 })],
  burstIn: [noise('lowpass', 240, { seconds: 0.4, volume: 1 }), noise('bandpass', 1100, { seconds: 0.16, volume: 0.5 }), MOAN],
  leapt: [noise('bandpass', 700, { seconds: 0.2, volume: 0.8 }), tone('triangle', [240, 620], { seconds: 0.16, volume: 0.14 })],
  squeaked: [tone('sine', [1900, 3100], { seconds: 0.18, volume: 0.2 }), tone('sine', [2900, 2100], { seconds: 0.4, volume: 0.16 })],
  binned: [noise('lowpass', 300, { seconds: 0.2, volume: 0.6 }), noise('bandpass', 1800, { seconds: 0.25, volume: 0.15 })],
  chopped: [noise('highpass', 2600, { seconds: 0.05, volume: 0.4 }), noise('lowpass', 300, { seconds: 0.08, volume: 0.7 })],
  prepared: [tone('sine', [1320, 1318], { seconds: 0.9, volume: 0.14 }), tone('sine', [2640, 2630], { seconds: 0.5, volume: 0.05 })],
  spoiled: [tone('sawtooth', [150, 70], { seconds: 0.35, volume: 0.05 }), noise('bandpass', 500, { seconds: 0.4, volume: 0.15 })],
  arrived: [tone('sine', [1560, 1550], { seconds: 0.5, volume: 0.05 }), tone('sine', [1170, 1165], { seconds: 0.8, volume: 0.05 })],
  sickened: [voice(210, [900, 500, 300], { seconds: 0.8, volume: 0.35 })],
  turned: [MOAN, noise('lowpass', 200, { seconds: 0.6, volume: 0.4 })],
  calmed: [CHOMP, ...CHING, voice(55, [300, 420, 260], { seconds: 0.5, volume: 0.35 })],
  stormedOut: [voice(170, [700, 420, 380], { seconds: 0.4, volume: 0.3 })],
  brokeLoose: [voice(62, [320, 900, 240], { seconds: 2, volume: 0.6 }), noise('lowpass', 160, { seconds: 0.7, volume: 0.9 })],
  fed: [...CHING, CHOMP],
  refused: [voice(150, [520, 380, 360], { seconds: 0.3, volume: 0.3 })],
  bitten: [CHOMP, noise('bandpass', 1900, { seconds: 0.08, volume: 0.4 }), voice(300, [1300, 1100, 700], { seconds: 0.5, volume: 0.4 })],
  ended: [tone('sine', [660, 655], { seconds: 2, volume: 0.15 }), tone('sine', [440, 437], { seconds: 2.4, volume: 0.15 })],
};

const HIGHEST = 14;
const SEMITONE = 2 ** (1 / 12);

/** The layers of one event. Every meal in a row rings one half tone higher. */
export function soundOf(event: GameEvent): readonly Layer[] {
  const layers = SOUNDS[event.type];
  if (!('streak' in event)) return layers;
  const pitch = SEMITONE ** Math.min(HIGHEST, event.streak - 1);
  return layers.map((layer) => (layer.source === 'tone' ? { ...layer, from: layer.from * pitch, to: layer.to * pitch } : layer));
}
