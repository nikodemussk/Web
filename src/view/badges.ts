import type { IngredientId } from '../data/ingredients.ts';
import { INGREDIENTS } from '../data/ingredients.ts';
import type { GameState } from '../game/index.ts';
import { stationOf } from '../game/index.ts';
import type { Quad } from './quads.ts';

/** Pictures in the badge sheet, in this order. `rotten` is any food that is burnt, rotten or poisonous. */
export const ICONS = ['meat', 'fish', 'mushroom', 'rotten', 'alarm', 'done'] as const;
export type Icon = (typeof ICONS)[number];
const ICON_OF: Readonly<Record<IngredientId, Icon>> = { meat: 'meat', fish: 'fish', mushroom: 'mushroom' };

type Tone = 'human' | 'zombie' | 'cooking' | 'ready' | 'burning' | 'chopping';
export interface Badge {
  readonly at: Quad['at'];
  readonly icon: Icon;
  readonly tone: Tone;
  /** How much of the ring is filled, 0 to 1. */
  readonly share: number;
  /** Calls for attention by jumping. */
  readonly urgent: boolean;
}

const ORDER_HEIGHT = 2.24;
const FOOD_HEIGHT = 1.42;
const HURRY = 0.3;
/** Heat runs from 1 to 2 before food is burnt. From here on the ring warns. */
const WARNING = 1.45;

function orders({ customers }: GameState): Badge[] {
  return customers.flatMap(({ kind, wants, at, phase }): Badge[] => {
    if (phase.is !== 'seated') return [];
    const icon = kind === 'zombie' ? 'rotten' : ICON_OF[wants];
    return [{ at: { x: at.x, y: ORDER_HEIGHT, z: at.z }, icon, tone: kind, share: Math.max(0, phase.patience), urgent: phase.patience < HURRY }];
  });
}

type Food = GameState['foods'][number];
function progress({ prep, ingredient }: Food): Omit<Badge, 'at'> | null {
  switch (prep.stage) {
    case 'sliced': return null;
    case 'whole': {
      const { by, ...rest } = INGREDIENTS[ingredient].prep;
      const chops = by === 'knife' && 'chops' in rest ? rest.chops : 1;
      return { icon: ICON_OF[ingredient], tone: 'chopping', share: 1 - prep.chopsLeft / chops, urgent: false };
    }
    case 'heating':
      if (prep.heat >= 2) return null;
      if (prep.heat < 1) return { icon: ICON_OF[ingredient], tone: 'cooking', share: prep.heat, urgent: false };
      return prep.heat < WARNING
        ? { icon: 'done', tone: 'ready', share: 2 - prep.heat, urgent: false }
        : { icon: 'alarm', tone: 'burning', share: 2 - prep.heat, urgent: true };
  }
}

/** Progress of everything on a stove or a board. */
function work(state: GameState): Badge[] {
  return state.foods.flatMap((food): Badge[] => {
    const station = stationOf(state, food);
    const shown = station?.kind === 'stove' || station?.kind === 'board' ? progress(food) : null;
    return station && shown ? [{ ...shown, at: { x: station.at.x, y: FOOD_HEIGHT, z: station.at.z } }] : [];
  });
}

/** Everything the player must read off the kitchen in one look. */
export const badgesOf = (state: GameState): Badge[] => [...orders(state), ...work(state)];
