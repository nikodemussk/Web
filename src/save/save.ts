import { PRESETS, SETTING_IDS, SLIDERS, type SettingId } from '../data/difficulty.ts';
import type { Save } from '../session/index.ts';
/** A function, because a browser can refuse even to hand out its storage. */
type OpenStore = () => Pick<Storage, 'getItem' | 'setItem'>;

/** The 2 is for the second set of rules. Scores and settings of the first do not compare. */
const KEY = 'rotten-diner-2';
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const finite = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

/** Turns anything into a valid save: unknown numbers become the Normal preset, others are clamped to the slider. */
export function parseSave(raw: unknown): Save {
  const save = isRecord(raw) ? raw : {};
  const stored = isRecord(save.settings) ? save.settings : {};
  const setting = (id: SettingId): number => {
    const { min, max } = SLIDERS[id];
    return Math.min(max, Math.max(min, finite(stored[id], PRESETS.Normal[id])));
  };
  const settings: Record<SettingId, number> = { ...PRESETS.Normal };
  for (const id of SETTING_IDS) settings[id] = setting(id);
  return { settings, best: Math.max(0, Math.floor(finite(save.best, 0))), muted: save.muted === true };
}

export function load(open: OpenStore): Save {
  try {
    return parseSave(JSON.parse(open().getItem(KEY) ?? 'null'));
  } catch {
    return parseSave(null); // broken JSON or storage switched off
  }
}

export function store(open: OpenStore, save: Save): void {
  try {
    open().setItem(KEY, JSON.stringify(save));
  } catch {
    // Storage is full or switched off: the game plays on without saving.
  }
}
