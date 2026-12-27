import { INGREDIENTS, INGREDIENT_IDS } from '../data/ingredients.ts';
import { STATIONS, type Point } from '../data/kitchen.ts';
import {
  accepts, distance, foodPosition, intentOf, isBad, nextStop, qualityOf, servingPoint, standable, stationOf,
  type GameState, type Input, type Intent,
} from '../game/index.ts';

type Food = GameState['foods'][number];
type Customer = GameState['customers'][number];
/** A bot sees what a player sees and answers with what a player can press. It keeps no memory. */
type Bot = (state: GameState) => Input;
interface Goal {
  readonly do: Intent['do'];
  readonly at: Point;
}

/** Metres. Closer than this the bot heads for the spot itself and slows down. */
const NEAR = 0.12;
const SLOWDOWN = 0.3;
const SAME_SPOT = 0.01;
const HEATS_OR_CUTS: ReadonlySet<string | undefined> = new Set(['stove', 'board']);
const IDLE: Input = { x: 0, z: 0, action: false };

const wouldTake = (food: Food) => (c: Customer): boolean => {
  switch (c.kind) {
    case 'zombie': return isBad(food);
    case 'human': return qualityOf(food) === 'good' && food.ingredient === c.wants;
  }
};

const urgency = (c: Customer): number => (c.phase.is === 'seated' ? c.phase.patience : 0);

const freeTool = (state: GameState, food: Food) =>
  qualityOf(food) === 'raw'
    ? STATIONS.find((s) => (s.kind === 'stove' || s.kind === 'board') && accepts(state, s, food))
    : undefined;

function withFood(state: GameState, held: Food): Goal | null {
  const [guest] = state.customers
    .filter((c) => servingPoint(c) && wouldTake(held)(c))
    .sort((a, b) => urgency(a) - urgency(b));
  const pass = guest && servingPoint(guest);
  if (pass) return { do: 'serve', at: pass };
  const free = STATIONS.filter((s) => accepts(state, s, held));
  const spot = isBad(held) ? undefined : (freeTool(state, held) ?? free.find((s) => s.kind === 'counter'));
  if (spot) return { do: 'put', at: spot.at };
  const bin = free.find((s) => s.kind === 'bin');
  return bin ? { do: 'bin', at: bin.at } : null;
}

function emptyHanded(state: GameState): Goal | null {
  const waiting = state.customers.filter((c) => servingPoint(c));
  const ready = state.foods.find((f) => waiting.some(wouldTake(f)));
  if (ready) return { do: 'take', at: foodPosition(state, ready) };
  const onBoard = state.foods.find((f) => f.prep.stage === 'whole' && stationOf(f)?.kind === 'board');
  if (onBoard) return { do: 'chop', at: foodPosition(state, onBoard) };
  const [, spareRubbish] = state.foods.filter(isBad);
  const parked = state.foods.find((f) => !HEATS_OR_CUTS.has(stationOf(f)?.kind) && freeTool(state, f));
  const tidy = spareRubbish ?? parked;
  if (tidy) return { do: 'take', at: foodPosition(state, tidy) };

  const wanted = INGREDIENT_IDS.find((id) => {
    const orders = waiting.filter((c) => c.kind === 'human' && c.wants === id).length;
    return orders > state.foods.filter((f) => f.ingredient === id && !isBad(f)).length;
  });
  const burnable = INGREDIENT_IDS.find((id) => INGREDIENTS[id].prep.by === 'heat');
  const next = wanted ?? (state.foods.length < waiting.length ? burnable : undefined);
  const crate = STATIONS.find((s) => s.kind === 'crate' && s.ingredient === next);
  return crate ? { do: 'grab', at: crate.at } : null;
}

function towards(from: Point, to: Point): Input {
  const stand = standable(to);
  const stop = distance(from, stand) < NEAR ? to : nextStop(from, stand);
  const pull = Math.max(distance(from, stop), SLOWDOWN);
  return { x: (stop.x - from.x) / pull, z: (stop.z - from.z) / pull, action: false };
}

const cook: Bot = (state) => {
  const held = state.foods.find((f) => f.place.in === 'hand');
  const goal = held ? withFood(state, held) : emptyHanded(state);
  if (!goal) return IDLE;
  const intent = intentOf(state);
  const inPlace = intent?.do === goal.do && distance(intent.at, goal.at) < SAME_SPOT;
  return inPlace ? { ...IDLE, action: !state.chef.pressing } : towards(state.chef.at, goal.at);
};

export const BOTS = { idle: () => IDLE, cook } satisfies Record<string, Bot>;
