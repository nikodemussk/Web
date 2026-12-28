import { CHEF_START, tileAt, tileCentre, type Point, type Tile } from '../data/kitchen.ts';
import {
  distance, isOnFloor, moveItem, planOf, sameTile, spotsOf, stroll, without,
  type GameEvent, type GameState, type Input, type Layout, type Placed, type Problem, type Spots,
} from '../game/index.ts';

/** What the pointer is over. A table top hides the floor behind it, so both can be meant. */
export interface Aim { readonly top: Tile; readonly floor: Tile }

/** What the chef does while the player rearranges the kitchen. */
export interface Hand {
  /** The tile in front of him, where he lifts and puts down. */
  readonly at: Tile;
  /** What he carries. It is not in the layout now. Its tile is where it came from. */
  readonly held: Placed | null;
  /** Tiles the player pointed at. He walks to each and uses his hands there. */
  readonly errands: readonly Tile[];
  /** The thing the pointer went down on. Letting go elsewhere sends him there with it. */
  readonly pressed: Tile | null;
  /** Why he cannot put it down here. */
  readonly problem: Problem | null;
}
export type HandMove =
  | { readonly do: 'press' | 'release'; readonly aim: Aim }
  | { readonly do: 'cancel' };

export const EMPTY_HAND: Hand = { at: CHEF_START, held: null, errands: [], pressed: null, problem: null };

interface Bench { readonly hand: Hand; readonly state: GameState }
type Worked = Bench & { readonly events: readonly GameEvent[] };

/** Heavy things slow him down to this share of his speed. */
const LOADED = 0.62;
/** Metres. Closer than this to his goal he slows down, and then he is there. */
const SLOWDOWN = 0.3;
const THERE = 0.07;
/** A pull too weak to move him, but he turns that way. */
const NUDGE = 1e-4;
const MOST_STOPS = 12;
const REST: Input = { x: 0, z: 0, action: false, skill: null };

const thingAt = (layout: Layout, tile: Tile): Placed | null => layout.find((placed) => sameTile(placed, tile)) ?? null;
/** Things are tall: a press on a top means the thing, everything else means the floor. */
const meant = (layout: Layout, { top, floor }: Aim): Tile => (thingAt(layout, top) ? top : floor);
const around = ({ col, row }: Tile): readonly Tile[] =>
  [{ col, row: row + 1 }, { col: col - 1, row }, { col: col + 1, row }, { col, row: row - 1 }];

/** The tile the chef looks at. Always a direct neighbour of his own. */
function tileAhead({ chef: { at, facing } }: GameState): Tile {
  const { col, row } = tileAt(at);
  return Math.abs(facing.x) > Math.abs(facing.z)
    ? { col: col + Math.sign(facing.x), row }
    : { col, row: row + Math.sign(facing.z) };
}

/** Every thing, with what is carried back where it came from. */
const complete = ({ hand: { held }, state: { layout } }: Bench): Layout => (held ? [...layout, held] : layout);
export const spotsNow = (bench: Bench): Spots => spotsOf(complete(bench));

/** The chef may stand a little over the edge of the tile where something now is. */
function refit(state: GameState, layout: Layout): GameState {
  const at = planOf({ layout }).standable(state.chef.at);
  return { ...state, layout, chef: { ...state.chef, at, velocity: { x: 0, z: 0 } } };
}

function lift({ hand, state }: Bench, tile: Tile): Worked {
  const held = thingAt(state.layout, tile);
  if (!held) return { hand, state, events: [] };
  return { hand: { ...hand, held }, state: { ...state, layout: without(state.layout, held.id) }, events: [{ type: 'lifted', at: tileCentre(tile) }] };
}

/** Puts it down. If something stood there, he takes that up instead, and its place is where the first one came from. */
function putDown(bench: Bench, held: Placed, tile: Tile): Worked {
  const { hand, state } = bench;
  const moved = moveItem(complete(bench), held.id, tile);
  if ('problem' in moved) return { ...bench, events: [] };
  const swapped = thingAt(state.layout, tile);
  const next = swapped && (moved.layout.find(({ id }) => id === swapped.id) ?? null);
  const layout = next ? without(moved.layout, next.id) : moved.layout;
  return { hand: { ...hand, held: next }, state: refit(state, layout), events: [{ type: 'setDown', at: tileCentre(tile) }] };
}

const useHands = (bench: Bench, tile: Tile): Worked =>
  bench.hand.held ? putDown(bench, bench.hand.held, tile) : lift(bench, tile);

function wayLength(layout: Layout, from: Point, to: Point): number {
  const { nextStop } = planOf({ layout });
  let [here, length] = [from, 0];
  for (let i = 0; i < MOST_STOPS && here !== to; i++) {
    const stop = nextStop(here, to);
    length += distance(here, stop);
    here = stop;
  }
  return length;
}

/** Where he has to stand for an errand: on a free tile itself, or beside a thing and beside the place for one. */
function standFor({ hand: { held }, state: { layout, chef } }: Bench, tile: Tile): Point {
  if (!held && !thingAt(layout, tile)) return tileCentre(tile);
  const spots = around(tile).filter((next) => isOnFloor(next) && !thingAt(layout, next)).map(tileCentre);
  const ways = spots.map((at) => ({ at, length: wayLength(layout, chef.at, at) }));
  return ways.reduce((best, way) => (way.length < best.length ? way : best), { at: tileCentre(tile), length: Infinity }).at;
}

const towards = (from: Point, to: Point, pull: number): Input => {
  const length = Math.max(NUDGE, distance(from, to));
  return { ...REST, x: ((to.x - from.x) / length) * pull, z: ((to.z - from.z) / length) * pull };
};

/** One step of walking to a tile the player pointed at, and using the hands there. */
function runErrand(bench: Bench, tile: Tile): Worked {
  const { hand, state } = bench;
  const { at } = state.chef;
  const goal = standFor(bench, tile);
  const left = distance(at, goal);
  if (left > THERE) {
    const pull = Math.min(1, left / SLOWDOWN);
    return { hand, state: walk(bench, towards(at, planOf(state).nextStop(at, goal), pull)), events: [] };
  }
  const turned = walk(bench, towards(goal, tileCentre(tile), NUDGE));
  return useHands({ hand: { ...hand, errands: hand.errands.slice(1) }, state: turned }, tile);
}

function walk({ hand, state }: Bench, { x, z, action }: Input): GameState {
  const strength = (hand.held ? LOADED : 1) / Math.max(1, Math.hypot(x, z));
  return stroll(state, { x: x * strength, z: z * strength, action, skill: null });
}

/** The keys win over what was pointed at. */
function byKeys({ hand, state }: Bench, input: Input): Worked {
  const bench = { hand: { ...hand, errands: [] }, state: walk({ hand, state }, input) };
  const isPressed = input.action && !state.chef.pressing;
  return isPressed ? useHands(bench, tileAhead(bench.state)) : { ...bench, events: [] };
}

function problemAt(bench: Bench, tile: Tile): Problem | null {
  const { held } = bench.hand;
  const tried = held && moveItem(complete(bench), held.id, tile);
  return tried && 'problem' in tried ? tried.problem : null;
}

/** One step of the chef at work in the closed kitchen. */
export function work({ hand, state }: Bench, input: Input): Worked {
  const [errand] = hand.errands;
  const isIdle = input.x === 0 && input.z === 0 && !input.action;
  const done = errand && isIdle ? runErrand({ hand, state }, errand) : byKeys({ hand, state }, input);
  const at = tileAhead(done.state);
  const isKnown = done.hand.held === hand.held && done.state.layout === state.layout && sameTile(at, hand.at);
  return { ...done, hand: { ...done.hand, at, problem: isKnown ? hand.problem : problemAt(done, at) } };
}

/** The player points at something, or wants it back where it was. */
export function direct({ hand, state: { layout } }: Bench, move: HandMove): Hand {
  if (move.do === 'cancel') return { ...hand, errands: hand.held ? [hand.held] : [], pressed: null };
  const tile = meant(layout, move.aim);
  if (move.do === 'press') {
    if (!isOnFloor(tile)) return hand;
    return { ...hand, errands: [tile], pressed: !hand.held && thingAt(layout, tile) ? tile : null };
  }
  const isDrag = hand.pressed !== null && !sameTile(tile, hand.pressed) && isOnFloor(tile);
  return { ...hand, pressed: null, errands: isDrag ? [...hand.errands, tile] : hand.errands };
}
