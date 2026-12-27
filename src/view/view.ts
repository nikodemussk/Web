import { STEP } from '../data/rules.ts';
import { intentOf, type GameState, type Intent } from '../game/index.ts';
import { createAir } from './air.ts';
import { badgesOf } from './badges.ts';
import { createChef } from './chef.ts';
import { createCustomers } from './customers.ts';
import { createFoods } from './foods.ts';
import { drawIcons } from './icons.ts';
import { createMarker } from './marker.ts';
import { loadModels, type Models } from './models.ts';
import { between, type Moment } from './motion.ts';
import { crowdedKitchen } from './rehearsal.ts';
import { createRoom, FLOOR_HEIGHT, type Room } from './room.ts';
import { createSigns } from './signs.ts';
import { createStage, type Stage } from './stage.ts';

/** Draws the moment `alpha` (0..1) of the way from `prev` to `next`. */
interface Frame {
  readonly prev: GameState;
  readonly next: GameState;
  readonly alpha: number;
  readonly frameMs: number;
}

const LONGEST_STEP = 0.1;
const TABLE_HEIGHT = 0.95;

/** Turns game time into the time that passed since the last frame. Tells when another shift has begun. */
function createTime(): (frame: Frame) => Moment & { readonly isNewShift: boolean } {
  let last = 0;
  return ({ prev, alpha }) => {
    const time = (prev.tick + alpha) * STEP;
    const passed = time - last;
    last = time;
    return { time, seconds: Math.min(LONGEST_STEP, Math.max(0, passed)), isNewShift: passed < -STEP };
  };
}

/** How high above the floor the action button would act. */
function heightOf(intent: Intent | null, { foods }: GameState, room: Room): number {
  if (!intent || intent.do === 'drop') return FLOOR_HEIGHT;
  if ('to' in intent && intent.to.in === 'station') return room.heightOf(intent.to.id);
  const place = 'food' in intent ? foods.find((f) => f.id === intent.food)?.place : undefined;
  if (place?.in === 'station') return room.heightOf(place.id);
  return place?.in === 'floor' ? FLOOR_HEIGHT : TABLE_HEIGHT;
}

const isCooking = ({ foods }: GameState): boolean => foods.some((f) => f.prep.stage === 'heating' && f.place.in === 'station');

/** Signs keep a readable size when the camera is far away, as on a phone. */
const signScale = ({ camera }: Stage): number => Math.max(1, Math.min(1.45, camera.position.length() / 13));

/** Puts everything on stage and answers with the function that moves and draws it. */
function build(canvas: HTMLCanvasElement, models: Models): (frame: Frame) => void {
  const chef = createChef(models);
  const room = createRoom(models);
  const stage = createStage(canvas, chef.setShells);
  const signs = createSigns(drawIcons(stage.renderer, models));
  const [air, marker] = [createAir(), createMarker()];
  const people = createCustomers(models, stage.scene);
  const foods = createFoods(models, stage.scene, { room, chef });
  stage.scene.add(room.root, chef.root, air.mesh);
  stage.overlay.add(marker.mesh, signs.mesh);
  const timeOf = createTime();

  const signal = (state: GameState, { time }: Moment): void => {
    const intent = intentOf(state);
    air.show(state, time);
    marker.show(intent, heightOf(intent, state, room), time);
    signs.show(badgesOf(state), time, signScale(stage));
    stage.lights.flicker(time, isCooking(state));
  };
  return (frame) => {
    const { prev, next, alpha, frameMs } = frame;
    const now = timeOf(frame);
    if (now.isNewShift) [people, foods].forEach((crowd) => crowd.clear());
    chef.update(frame, now);
    people.update(frame, now);
    room.swing(next.customers.map((c) => c.at), now);
    foods.update(next, now);
    signal(next, now);
    stage.render(frameMs, { at: between(prev.chef.at, next.chef.at, alpha), isHurt: next.chef.safeFor > 0 }, now);
  };
}

/** Loads the models and answers with the one function that draws the game. `onProgress` hears 0 to 1. */
export async function createView(canvas: HTMLCanvasElement, onProgress: (share: number) => void): Promise<{ draw(frame: Frame): void }> {
  const draw = build(canvas, await loadModels((share) => onProgress(share * 0.9)));
  const everyone = crowdedKitchen();
  draw({ prev: everyone, next: everyone, alpha: 1, frameMs: 16 });
  onProgress(1);
  return { draw };
}
