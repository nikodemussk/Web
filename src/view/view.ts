import { STEP } from '../data/rules.ts';
import type { Point, Tile } from '../data/kitchen.ts';
import { intentOf, planOf, type GameEvent, type GameState, type Intent, type Problem } from '../game/index.ts';
import { createImpacts } from './impact.ts';
import { createAim, type Aim } from './aim.ts';
import { createAir } from './air.ts';
import { badgesOf } from './badges.ts';
import { createBlueprint } from './blueprint.ts';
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
  /** What happened since the last frame. */
  readonly events: readonly GameEvent[];
  readonly frameMs: number;
  /** The player's hand while the kitchen is rearranged, or null during a shift. */
  readonly hand: Carrying | null;
}
/** What the hand carries, and over which tile. */
interface Carrying { readonly at: Tile; readonly held: string | null; readonly problem: Problem | null }

export interface View {
  readonly draw: (frame: Frame) => void;
  readonly aim: Aim;
}

const LONGEST_STEP = 0.1;
const TABLE_HEIGHT = 0.95;
/** Guests sit here, and only their upper body shows. */
const BEHIND_COUNTER = -2.4;
const CHEST = 1.3;

/** Turns game time into the time that passed since the last frame. Tells when another shift has begun. */
function createTime(): (frame: Frame) => Moment & { readonly isNewShift: boolean } {
  let last = 0;
  return ({ prev, alpha, hand, frameMs }) => {
    const time = (prev.tick + alpha) * STEP;
    const passed = time - last;
    last = time;
    /* No time passes while the player moves furniture, but the picture must still follow the hand. */
    const seconds = hand ? frameMs / 1000 : passed;
    return { time, seconds: Math.min(LONGEST_STEP, Math.max(0, seconds)), isNewShift: passed < -STEP };
  };
}

/** How high above the floor the action button would act. */
function throwHeight(state: GameState, { x, z }: Point, room: Room): number {
  const tool = planOf(state).stations.find((s) => s.at.x === x && s.at.z === z);
  if (tool) return room.heightOf(tool.id);
  return z < BEHIND_COUNTER ? CHEST : FLOOR_HEIGHT;
}

function heightOf(intent: Intent | null, state: GameState, room: Room): number {
  if (!intent) return FLOOR_HEIGHT;
  if (intent.do === 'throw') return throwHeight(state, intent.at, room);
  if ('to' in intent && intent.to.in === 'station') return room.heightOf(intent.to.id);
  const place = 'food' in intent ? state.foods.find((f) => f.id === intent.food)?.place : undefined;
  if (place?.in === 'station') return room.heightOf(place.id);
  return place?.in === 'floor' ? FLOOR_HEIGHT : TABLE_HEIGHT;
}

/** The middle of all stoves in use. */
function fireOf(state: GameState): Point | null {
  const hot = planOf(state).stations.filter((s) => s.kind === 'stove' && state.foods.some((f) => f.place.in === 'station' && f.place.id === s.id));
  const [first] = hot;
  if (!first) return null;
  const middle = (axis: 'x' | 'z'): number => hot.reduce((sum, { at }) => sum + at[axis], 0) / hot.length;
  return { x: middle('x'), z: middle('z') };
}

const isUnderAttack = ({ horde, customers }: GameState): boolean =>
  horde.waiting > 0 || customers.some((c) => c.phase.is === 'loose');

/** Signs keep a readable size when the camera is far away, as on a phone. */
const signScale = ({ camera }: Stage): number => Math.max(1, Math.min(1.45, camera.position.length() / 13));

/** Puts everything on stage and answers with the function that moves and draws it. */
function build(canvas: HTMLCanvasElement, models: Models): View {
  const chef = createChef(models);
  const room = createRoom(models);
  const stage = createStage(canvas, chef.setShells);
  const signs = createSigns(drawIcons(stage.renderer, models));
  const [air, marker, blueprint] = [createAir(), createMarker(), createBlueprint()];
  const people = createCustomers(models, stage.scene);
  const foods = createFoods(models, stage.scene, { room, chef });
  stage.scene.add(room.root, chef.root, air.mesh, blueprint.mesh);
  stage.overlay.add(marker.mesh, signs.mesh);
  const impacts = createImpacts();
  stage.scene.add(impacts.mesh);
  stage.overlay.add(impacts.words);
  const timeOf = createTime();

  const signal = ({ next: state, hand }: Frame, { time }: Moment): void => {
    const intent = hand ? null : intentOf(state);
    air.show(state, time);
    marker.show(intent, heightOf(intent, state, room), time);
    signs.show(badgesOf(state), time, signScale(stage));
    stage.lights.flicker(time, fireOf(state));
    stage.lights.alarm(time, isUnderAttack(state));
  };
  const draw = (frame: Frame): void => {
    const { prev, next, alpha, frameMs, hand } = frame;
    const { isNewShift, ...now } = timeOf(frame);
    if (isNewShift) [people, foods, impacts].forEach((crowd) => crowd.clear());
    stage.kick(impacts.add(frame.events, now.time));
    impacts.show(now.time, signScale(stage));
    room.arrange(next.layout, hand, now);
    blueprint.show(hand);
    chef.update(frame, now);
    chef.root.visible = !hand;
    people.update(frame, now);
    room.swing(next.customers.map((c) => c.at), now);
    foods.update(next, now);
    signal(frame, now);
    stage.render(frameMs, { at: between(prev.chef.at, next.chef.at, alpha), isOverview: hand !== null }, now);
  };
  return { draw, aim: createAim(canvas, stage.camera, TABLE_HEIGHT) };
}

/** Loads the models and answers with the drawing of the game. `onProgress` hears 0 to 1. */
export async function createView(canvas: HTMLCanvasElement, onProgress: (share: number) => void): Promise<View> {
  const view = build(canvas, await loadModels((share) => onProgress(share * 0.9)));
  const everyone = crowdedKitchen();
  view.draw({ prev: everyone, next: everyone, alpha: 1, events: [], frameMs: 16, hand: null });
  onProgress(1);
  return view;
}
