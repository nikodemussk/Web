import type { Object3D } from 'three';
import { distance, foodPosition, type GameState } from '../game/index.ts';
import type { Chef } from './chef.ts';
import { createCrowd } from './crowd.ts';
import { createDish, type Dish } from './dish.ts';
import type { Models } from './models.ts';
import { clamp, follow, mix, type Moment } from './motion.ts';
import { FLOOR_HEIGHT, type Room } from './room.ts';

type Food = GameState['foods'][number];
const HELD_SIZE = 1.15;
/** Metres: where a throw starts, where it ends, and how high it rises in between. */
const [HAND_HEIGHT, CATCH_HEIGHT, ARC] = [1.25, 1.1, 0.55];
/** Radians a dish turns per metre of flight. */
const SPIN = 2.6;

/** Every dish on a station, on the floor or in the chef's hands. */
export function createFoods(models: Models, parent: Object3D, { room, chef }: { room: Room; chef: Chef }) {
  const crowd = createCrowd<Food, Dish>(parent, () => createDish(models));
  const place = ({ root }: Dish, food: Food, { state, now }: { state: GameState; now: Moment }): void => {
    if (food.place.in === 'hand') {
      chef.hands.getWorldPosition(root.position); // also brings the joints above the hands up to date
      root.quaternion.copy(chef.root.quaternion);
      root.scale.setScalar(HELD_SIZE);
      return;
    }
    const { x, z } = foodPosition(state, food);
    if (food.place.in === 'air') {
      const { from, to, flown } = food.place;
      const share = clamp(flown / Math.max(flown, distance(from, to)));
      root.position.set(x, mix(HAND_HEIGHT, CATCH_HEIGHT, share) + Math.sin(share * Math.PI) * ARC, z);
      root.rotation.set(flown * SPIN, 0, flown * SPIN * 0.6);
      return;
    }
    root.rotation.set(0, 0, 0);
    const y = food.place.in === 'station' ? room.heightOf(food.place.id) : FLOOR_HEIGHT;
    const share = now.seconds > 0 ? follow(22, now) : 1;
    root.position.lerp({ x, y, z }, share);
    root.scale.setScalar(1);
  };
  return {
    clear: crowd.clear,
    update(state: GameState, now: Moment): void {
      crowd.update(state.foods, (dish, food) => {
        dish.show(food);
        place(dish, food, { state, now });
      });
    },
  };
}
