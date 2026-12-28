import { playLayer, type Spot } from './layers.ts';
import type { Layer } from './sounds.ts';

/** How the band plays: beats a minute, and whether the drums join in. */
export interface Mood { readonly tempo: number; readonly wild: boolean }

const LOOK_AHEAD_SECONDS = 0.35;
const NOTES_PER_BEAT = 2;
const A2 = 110;
/** One note in semitones above A for each half beat. Null is a rest. Bass on the beat, chords between, like a small brass band. */
const BASS = [0, null, 7, null, 0, null, 7, null, 5, null, 12, null, 5, null, 0, null, 7, null, 14, null, 7, null, 2, null, 0, null, 7, null, 0, 2, 3, 7] as const;
const TUNE = [12, null, 15, 14, 12, null, 19, null, 17, 15, 17, null, 20, null, 17, null, 16, null, 19, 16, 14, null, 11, null, 12, 15, 14, 11, 12, null, null, null] as const;
/** Root of the minor chord in each bar of eight notes. The third bar is major. */
const CHORDS = [[12, 15, 19], [17, 20, 24], [19, 23, 26], [12, 15, 19]] as const;

const hz = (semitones: number): number => A2 * 2 ** (semitones / 12);
const pluck = (wave: OscillatorType, semitones: number, shape: { seconds: number; volume: number }): Layer =>
  ({ source: 'tone', wave, from: hz(semitones), to: hz(semitones), ...shape });
const HAT: Layer = { source: 'noise', filter: 'highpass', hz: 7000, seconds: 0.05, volume: 0.12 };
const THUMP: Layer = { source: 'tone', wave: 'sine', from: 130, to: 45, seconds: 0.16, volume: 0.5 };

/** Everything that sounds on one half beat. */
function notesAt(index: number, { wild }: Mood): readonly Layer[] {
  const step = index % BASS.length;
  const offbeat = step % 2 === 1;
  const [bass, tune] = [BASS[step] ?? null, TUNE[step] ?? null];
  const chord = offbeat ? (CHORDS[Math.floor(step / 8)] ?? []) : [];
  return [
    ...(bass === null ? [] : [pluck('triangle', bass, { seconds: 0.26, volume: 0.4 })]),
    ...chord.map((note) => pluck('triangle', note, { seconds: 0.09, volume: 0.07 })),
    ...(tune === null ? [] : [pluck('square', tune + 12, { seconds: 0.16, volume: wild ? 0.05 : 0.03 })]),
    ...(wild ? [offbeat ? HAT : THUMP] : []),
  ];
}

/** Call it often with the mood of the moment. It books the notes that are due shortly. */
export function createMusic({ target, noise }: Omit<Spot, 'at'>): (mood: Mood) => void {
  let index = 0;
  let due = 0;
  return (mood) => {
    const now = target.context.currentTime;
    due = Math.max(due, now);
    while (due < now + LOOK_AHEAD_SECONDS) {
      for (const layer of notesAt(index, mood)) playLayer(layer, { target, noise, at: due });
      due += 60 / mood.tempo / NOTES_PER_BEAT;
      index++;
    }
  };
}
