import * as THREE from 'three';
import { INGREDIENT_IDS, type IngredientId } from '../data/ingredients.ts';
import { qualityOf, type GameState, type Quality } from '../game/index.ts';
import { meshesOf, partsOf, type Models } from './models.ts';
import { clamp } from './motion.ts';
import { createCoat, createPainted, type Coat } from './surface.ts';

type Food = GameState['foods'][number];
type Look = Pick<Food, 'ingredient' | 'prep' | 'rot'>;
type DishName = `${IngredientId}-${'whole' | 'prepared'}`;

const DISHES = INGREDIENT_IDS.flatMap((id): DishName[] => [`${id}-whole`, `${id}-prepared`]);

interface Paint { readonly tint: readonly [number, number, number]; readonly amount: number; readonly glow: readonly [number, number, number] }
/** The colours that say at a glance whether food is fit to serve, and to whom. */
const PAINT: Readonly<Record<Quality, Paint>> = {
  raw: { tint: [0.32, 0.13, 0.05], amount: 0, glow: [0, 0, 0] },
  good: { tint: [0.32, 0.13, 0.05], amount: 0, glow: [0.02, 0.01, 0.002] },
  burnt: { tint: [0.012, 0.01, 0.009], amount: 0.93, glow: [0.05, 0.006, 0] },
  rotten: { tint: [0.1, 0.17, 0.02], amount: 0.84, glow: [0.02, 0.05, 0] },
  poisonous: { tint: [0.2, 0.03, 0.42], amount: 0.72, glow: [0.13, 0.005, 0.34] },
};
const ROT_TINT = PAINT.rotten.tint;

const isPrepared = ({ prep }: Look): boolean => prep.stage === 'sliced' || (prep.stage === 'heating' && prep.heat >= 1);

/** Raw food browns while it cooks, cooked food darkens before it burns, and old food turns green before it is rotten. */
export function paintOf(food: Look & Pick<Food, 'id' | 'place'>): Paint {
  const paint = PAINT[qualityOf(food)];
  if (paint.amount > 0) return paint;
  const heat = food.prep.stage === 'heating' ? food.prep.heat : 0;
  const cooked = heat < 1 ? heat * 0.5 : clamp((heat - 1.35) * 0.9, 0, 0.55);
  const old = clamp((food.rot - 0.55) / 0.45) ** 2 * 0.5;
  return old > cooked ? { ...paint, tint: ROT_TINT, amount: old } : { ...paint, amount: cooked };
}

export interface Dish { readonly root: THREE.Group; readonly show: (food: Food) => void; readonly dispose: () => void }

function wear({ tint, amount, glow }: Coat, paint: Paint): void {
  tint.value.setRGB(...paint.tint);
  amount.value = paint.amount;
  glow.value.setRGB(...paint.glow);
}

/** One piece of food. It can look like every ingredient in every state. */
export function createDish(models: Models): Dish {
  const coat = createCoat('all');
  const root = new THREE.Group();
  root.add(...models('food').clone().children);
  const part = partsOf('food', root, DISHES);
  const meshes = meshesOf(root);
  const [first] = meshes.flatMap((mesh) => mesh.material);
  if (!first) throw new Error('Model file "food.glb" has no material');
  const material = createPainted(first, coat);
  for (const mesh of meshes) Object.assign(mesh, { material, castShadow: true, receiveShadow: true });
  return {
    root,
    show(food) {
      const shown: DishName = `${food.ingredient}-${isPrepared(food) ? 'prepared' : 'whole'}`;
      for (const name of DISHES) part(name).visible = name === shown;
      wear(coat, paintOf(food));
    },
    dispose: () => material.dispose(),
  };
}
