import { INGREDIENTS, INGREDIENT_IDS } from '../data/ingredients.ts';
import type { Point } from '../data/kitchen.ts';
import {
  accepts, distance, foodPosition, intentOf, isBad, planOf, qualityOf, servingPoint, stationOf,
  type GameState, type Input, type Intent, type Station,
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
/** A loose zombie this near gets whatever is in hand. */
const TOO_CLOSE = 2;
/** Dishes the bot keeps ready to burn for the next horde. */
const AMMUNITION = 3;
/** Metres of free way that are worth a leap. */
const LEAP = 2.6;
const HEATS_OR_CUTS: ReadonlySet<string | undefined> = new Set(['stove', 'board']);
const IDLE: Input = { x: 0, z: 0, action: false, skill: null };

const wouldTake = (food: Food) => (c: Customer): boolean => {
  switch (c.kind) {
    case 'zombie': return isBad(food);
    case 'human': return qualityOf(food) === 'good' && food.ingredient === c.wants;
  }
};

const urgency = (c: Customer): number => (c.phase.is === 'seated' ? c.phase.patience : 0);

/** How fast a station prepares food. 0 for those that do not. */
const strengthOf = (s: Station): number => (s.kind === 'stove' ? s.speed : s.kind === 'board' ? s.power : 0);

const freeTool = (state: GameState, food: Food) =>
  qualityOf(food) === 'raw'
    ? planOf(state).stations.filter((s) => accepts(state, s, food)).sort((a, b) => strengthOf(b) - strengthOf(a)).find((s) => strengthOf(s) > 0)
    : undefined;

/** The loose zombie nearest to the chef. */
const threatTo = ({ customers, chef }: GameState): Customer | undefined =>
  customers.filter((c) => c.phase.is === 'loose').sort((a, b) => distance(a.at, chef.at) - distance(b.at, chef.at))[0];

function withFood(state: GameState, held: Food): Goal | null {
  const threat = threatTo(state);
  if (threat && (isBad(held) || distance(threat.at, state.chef.at) < TOO_CLOSE)) return { do: 'throw', at: threat.at };
  const [guest] = state.customers
    .filter((c) => servingPoint(c) && wouldTake(held)(c))
    .sort((a, b) => urgency(a) - urgency(b));
  const pass = guest && servingPoint(guest);
  if (pass) return { do: 'serve', at: pass };
  const free = planOf(state).stations.filter((s) => accepts(state, s, held));
  const tables = free.flatMap((s) => (s.kind === 'counter' ? [s] : [])).sort((a, b) => (isBad(held) ? b.rot - a.rot : a.rot - b.rot));
  const spot = (isBad(held) ? undefined : freeTool(state, held)) ?? tables[0];
  if (spot) return { do: 'put', at: spot.at };
  const bin = free.find((s) => s.kind === 'bin');
  return bin ? { do: 'bin', at: bin.at } : null;
}

function emptyHanded(state: GameState): Goal | null {
  const waiting = state.customers.filter((c) => servingPoint(c) ?? c.phase.is === 'loose');
  const ready = state.foods.find((f) => waiting.some(wouldTake(f)));
  if (ready) return { do: 'take', at: foodPosition(state, ready) };
  const onBoard = state.foods.find((f) => f.prep.stage === 'whole' && stationOf(state, f)?.kind === 'board');
  if (onBoard) return { do: 'chop', at: foodPosition(state, onBoard) };
  const rubbish = state.foods.filter(isBad);
  const inTheWay = rubbish.find((f) => stationOf(state, f)?.kind !== 'counter');
  const parked = state.foods.find((f) => !HEATS_OR_CUTS.has(stationOf(state, f)?.kind) && freeTool(state, f));
  const tidy = inTheWay ?? parked;
  if (tidy) return { do: 'take', at: foodPosition(state, tidy) };

  const wanted = INGREDIENT_IDS.find((id) => {
    const orders = waiting.filter((c) => c.kind === 'human' && c.wants === id).length;
    return orders > state.foods.filter((f) => f.ingredient === id && !isBad(f)).length;
  });
  const burnable = INGREDIENT_IDS.find((id) => INGREDIENTS[id].prep.by === 'heat');
  const isShort = state.foods.length < waiting.length + AMMUNITION;
  const next = wanted ?? (isShort ? burnable : undefined);
  const crate = planOf(state).stations.find((s) => s.kind === 'crate' && s.ingredient === next);
  return crate ? { do: 'grab', at: crate.at } : null;
}

function towards(state: GameState, to: Point): Input {
  const from = state.chef.at;
  const { standable, nextStop } = planOf(state);
  const stand = standable(to);
  const stop = distance(from, stand) < NEAR ? to : nextStop(from, stand);
  const pull = Math.max(distance(from, stop), SLOWDOWN);
  const skill = distance(from, stop) > LEAP ? 'dash' : null;
  return { ...IDLE, skill, x: (stop.x - from.x) / pull, z: (stop.z - from.z) / pull };
}

/** Whether a squeak would stun someone who is about to bite. */
const isCornered = (state: GameState): boolean => {
  const { phase, at } = threatTo(state) ?? {};
  return phase?.is === 'loose' && phase.dazed <= 0 && at !== undefined && distance(at, state.chef.at) < TOO_CLOSE;
};

const play: Bot = (state) => {
  const held = state.foods.find((f) => f.place.in === 'hand');
  const goal = held ? withFood(state, held) : emptyHanded(state);
  if (!goal) return IDLE;
  const intent = intentOf(state);
  const inPlace = intent?.do === 'throw'
    ? goal.do === 'throw' && intent.customer !== null
    : intent?.do === goal.do && distance(intent.at, goal.at) < SAME_SPOT;
  return inPlace ? { ...IDLE, action: !state.chef.pressing } : towards(state, goal.at);
};

const cook: Bot = (state) => (isCornered(state) ? { ...play(state), skill: 'squeak' } : play(state));

export const BOTS = { idle: () => IDLE, cook } satisfies Record<string, Bot>;
