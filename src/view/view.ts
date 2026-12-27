import { INGREDIENTS } from '../data/ingredients.ts';
import type { Point } from '../data/kitchen.ts';
import { STEP } from '../data/rules.ts';
import { foodPosition, intentOf, qualityOf, type GameState, type Quality } from '../game/index.ts';
import { createCrowd } from './crowd.ts';
import { MOTION, poseOf, type Pose } from './pose.ts';
import { box, buildRoom, TABLE_TOP, type Box } from './shapes.ts';
import { createStage } from './stage.ts';

type Food = GameState['foods'][number];
type Customer = GameState['customers'][number];

/** Draws the moment `alpha` (0..1) of the way from `prev` to `next`. */
interface Frame {
  readonly prev: GameState;
  readonly next: GameState;
  readonly alpha: number;
  readonly frameMs: number;
}

/** Null wears the colour of the dish they want. */
const CUSTOMER_COLOR: Readonly<Record<Customer['kind'], number | null>> = { human: null, zombie: 0x8fbf5a };
const TINT: Readonly<Record<Quality, number | null>> = {
  raw: null, good: 0xd9a441, burnt: 0x161616, rotten: 0x6f8a2a, poisonous: 0x8a2ad9,
};
const FOOD_HEIGHT: Readonly<Record<Food['place']['in'], number>> = { hand: 1.6, station: TABLE_TOP + 0.1, floor: 0.07 };
const WALKING = 0.2;
const HIP = 0.72;

const mix = (from: Point, to: Point, alpha: number): Point =>
  ({ x: from.x + (to.x - from.x) * alpha, z: from.z + (to.z - from.z) * alpha });

function animate(mesh: Box, pose: Pose, time: number): void {
  const { bob, tilt, speed } = MOTION[pose];
  const wave = Math.sin(time * speed);
  mesh.position.y = HIP + Math.abs(wave) * bob;
  mesh.rotation.z = wave * tilt;
}

function moveTo(mesh: Box, { x, z }: Point): void {
  mesh.position.x = x;
  mesh.position.z = z;
}

function drawChef(chef: Box, { prev, next, alpha }: Frame, time: number): void {
  const { velocity, facing, at } = next.chef;
  moveTo(chef, mix(prev.chef.at, at, alpha));
  chef.rotation.y = Math.atan2(facing.x, facing.z);
  animate(chef, Math.hypot(velocity.x, velocity.z) > WALKING ? 'walk' : 'sit', time);
}

function drawHint(hint: Box, state: GameState): void {
  const intent = intentOf(state);
  hint.visible = intent !== null;
  if (intent) hint.position.set(intent.at.x, intent.do === 'drop' ? 0.02 : TABLE_TOP + 0.03, intent.at.z);
}

export function createView(canvas: HTMLCanvasElement): { draw(frame: Frame): void } {
  const { scene, render } = createStage(canvas);
  const chef = box([0.45, 1.5, 0.35], 0xffffff);
  const hint = box([0.5, 0.02, 0.5], 0xb6f23a);
  scene.add(...buildRoom(), chef, hint);
  const drawFoods = createCrowd<Food>(scene, () => box([0.26, 0.14, 0.22], 0xffffff));
  const drawCustomers = createCrowd<Customer>(scene, () => box([0.42, 1.4, 0.32], 0xffffff));

  return {
    draw(frame) {
      const { prev, next, alpha, frameMs } = frame;
      const time = (prev.tick + alpha) * STEP;
      drawChef(chef, frame, time);
      drawCustomers(next.customers, (mesh, customer) => {
        const before = prev.customers.find((c) => c.id === customer.id) ?? customer;
        moveTo(mesh, mix(before.at, customer.at, alpha));
        animate(mesh, poseOf(next, customer), time);
        mesh.material.color.setHex(CUSTOMER_COLOR[customer.kind] ?? INGREDIENTS[customer.wants].color);
      });
      drawFoods(next.foods, (mesh, food) => {
        moveTo(mesh, food.place.in === 'hand' ? chef.position : foodPosition(next, food));
        mesh.position.y = FOOD_HEIGHT[food.place.in];
        mesh.material.color.setHex(TINT[qualityOf(food)] ?? INGREDIENTS[food.ingredient].color);
      });
      drawHint(hint, next);
      render(frameMs);
    },
  };
}
