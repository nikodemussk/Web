import { PRESETS, SETTING_IDS, SLIDERS, type SettingId } from '../data/difficulty.ts';
import { INVENTORY } from '../data/items.ts';
import type { Tile } from '../data/kitchen.ts';
import { NIGHTS } from '../data/nights.ts';
import type { NightRecord, Save } from '../session/index.ts';
/** A function, because a browser can refuse even to hand out its storage. */
type OpenStore = () => Pick<Storage, 'getItem' | 'setItem'>;

/**
 * The 2 is for the second set of rules. A save from before there were nights keeps its settings.
 * It still has the old name of the game, so nobody loses their stars.
 */
const KEY = 'rotten-diner-2';
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const finite = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

const MOST_STARS = 3;
const count = (v: unknown, most = Infinity): number => Math.min(most, Math.max(0, Math.floor(finite(v, 0))));

function parseRecords(raw: unknown): readonly NightRecord[] {
  const list: readonly unknown[] = Array.isArray(raw) ? raw : [];
  return list.slice(0, NIGHTS.length).map((entry) =>
    isRecord(entry) ? { stars: count(entry.stars, MOST_STARS), coins: count(entry.coins) } : { stars: 0, coins: 0 });
}

/** Keeps the place of everything the game knows. Whether it fits is decided when the kitchen is set up. */
function parseSpots(raw: unknown): Save['spots'] {
  const stored = isRecord(raw) ? raw : {};
  return Object.fromEntries(INVENTORY.flatMap(({ id }): [string, Tile][] => {
    const tile = stored[id];
    return isRecord(tile) ? [[id, { col: count(tile.col), row: count(tile.row) }]] : [];
  }));
}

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
  return { settings, records: parseRecords(save.records), spots: parseSpots(save.spots), muted: save.muted === true };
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
