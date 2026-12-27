import { idsOf } from './ids.ts';

interface Slider { readonly label: string; readonly min: number; readonly max: number; readonly step: number; readonly unit: 's' | '%' | 'm/s' | '' }

/** The single list of tunable numbers. Settings, the sliders and the save parser are derived from it. */
export const SLIDERS = {
  shift: { label: 'Shift length', min: 90, max: 300, step: 10, unit: 's' },
  spawn: { label: 'Customers arrive every', min: 3, max: 12, step: 0.5, unit: 's' },
  zombie: { label: 'Zombie customers', min: 10, max: 80, step: 5, unit: '%' },
  patience: { label: 'Human patience', min: 20, max: 70, step: 1, unit: 's' },
  zpatience: { label: 'Zombie patience', min: 15, max: 60, step: 1, unit: 's' },
  cook: { label: 'Cooking time', min: 3, max: 10, step: 0.5, unit: 's' },
  burn: { label: 'Time before burning', min: 2, max: 8, step: 0.5, unit: 's' },
  rot: { label: 'Rot time', min: 15, max: 60, step: 1, unit: 's' },
  poison: { label: 'Poison mushrooms', min: 0, max: 60, step: 5, unit: '%' },
  rotten: { label: 'Rotten crate stock', min: 0, max: 40, step: 5, unit: '%' },
  zspeed: { label: 'Loose zombie speed', min: 1.5, max: 4, step: 0.1, unit: 'm/s' },
  wobble: { label: 'Chef wobble', min: 0, max: 100, step: 5, unit: '%' },
  lives: { label: 'Lives', min: 1, max: 6, step: 1, unit: '' },
} satisfies Record<string, Slider>;

export type SettingId = keyof typeof SLIDERS;
export type Settings = Readonly<Record<SettingId, number>>;
export const SETTING_IDS = idsOf(SLIDERS);

export type PresetName = 'Chill' | 'Normal' | 'Nightmare';
export const PRESETS: Readonly<Record<PresetName, Settings>> = {
  Chill: {
    shift: 150, spawn: 6, zombie: 35, patience: 55, zpatience: 45, cook: 5, burn: 6,
    rot: 40, poison: 20, rotten: 10, zspeed: 2, wobble: 20, lives: 4,
  },
  Normal: {
    shift: 180, spawn: 4.5, zombie: 50, patience: 45, zpatience: 36, cook: 5.5, burn: 4,
    rot: 32, poison: 30, rotten: 15, zspeed: 2.4, wobble: 40, lives: 3,
  },
  Nightmare: {
    shift: 210, spawn: 3.5, zombie: 65, patience: 36, zpatience: 28, cook: 6, burn: 2.5,
    rot: 24, poison: 40, rotten: 25, zspeed: 3, wobble: 70, lives: 2,
  },
};
export const PRESET_NAMES = idsOf(PRESETS);
