import { PRESETS, type Settings } from '../src/data/difficulty.ts';
import { SEATS, STATIONS, type Point } from '../src/data/kitchen.ts';
import { startShift, step, type GameEvent, type GameState, type Input } from '../src/game/index.ts';

type Mutable<T> = T extends object ? { -readonly [K in keyof T]: Mutable<T[K]> } : T;
type Food = GameState['foods'][number];
type Customer = GameState['customers'][number];

export const REST: Input = { x: 0, z: 0, action: false };
export const PRESS: Input = { x: 0, z: 0, action: true };

/** A calm shift: no random spawns, no poison, no stale stock, unless overridden. */
export function scene(edit: (s: Mutable<GameState>) => void = () => {}, settings: Partial<Settings> = {}): GameState {
  const calm = { ...PRESETS.Normal, poison: 0, rotten: 0, ...settings };
  const state = structuredClone(startShift(1, calm)) as Mutable<GameState>;
  state.spawnIn = 1e9;
  edit(state);
  return state;
}

export function run(state: GameState, seconds: number, input: Input = REST) {
  const events: GameEvent[] = [];
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    const next = step(state, input);
    state = next.state;
    events.push(...next.events);
  }
  return { state, events, types: events.map((e) => e.type) };
}

export function press(state: GameState) {
  const down = step(state, PRESS);
  return { ...step(down.state, REST), events: down.events, types: down.events.map((e) => e.type) };
}

export function stationAt(id: string): Point {
  const station = STATIONS.find((s) => s.id === id);
  if (!station) throw new Error(`no station ${id}`);
  return station.at;
}

/** Puts the chef 0.6 m in front of a spot, facing it. `side` 1 stands on the door side, -1 on the kitchen side. */
export function chefBy(s: Mutable<GameState>, at: Point, side: 1 | -1 = 1): void {
  s.chef.at = { x: at.x, z: at.z + 0.6 * side };
  s.chef.facing = { x: 0, z: -side };
}

export const steak = (food: Partial<Food> = {}): Mutable<Food> =>
  structuredClone({
    id: 100, ingredient: 'meat', place: { in: 'hand' }, prep: { stage: 'heating', heat: 1.2 }, rot: 0, ...food,
  });

export function guest(kind: 'human' | 'zombie', seat = 0, patience = 1): Mutable<Customer> {
  const at = { ...(SEATS[seat]?.stool ?? { x: 0, z: 0 }) };
  return { id: 200 + seat, kind, wants: 'meat', at, phase: { is: 'seated', seat, patience } };
}

export const pass = (seat = 0): Point => SEATS[seat]?.pass ?? { x: 0, z: 0 };
