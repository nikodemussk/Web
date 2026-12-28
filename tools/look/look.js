/* Feeds hand-made moments and bot-played shifts into the real view, and counts what the graphics card is asked to draw.
   shoot.mjs drives it. */
import { BOTS } from '../../src/bot/index.ts';
import { PRESETS } from '../../src/data/difficulty.ts';
import { SEATS } from '../../src/data/kitchen.ts';
import { setUp, startShift, step } from '../../src/game/index.ts';
import { createView } from '../../src/view/view.ts';

const canvas = document.querySelector('canvas');
if (!canvas) throw new Error('no canvas');

const drawn = { calls: 0, triangles: 0 };
const count = (mode, vertices, copies = 1) => {
  drawn.calls++;
  if (mode === WebGL2RenderingContext.TRIANGLES) drawn.triangles += (vertices / 3) * copies;
};
const gl = WebGL2RenderingContext.prototype;
const { drawElements, drawArrays, drawElementsInstanced, drawArraysInstanced } = gl;
gl.drawElements = function (mode, n, type, offset) { count(mode, n); drawElements.call(this, mode, n, type, offset); };
gl.drawArrays = function (mode, first, n) { count(mode, n); drawArrays.call(this, mode, first, n); };
gl.drawElementsInstanced = function (mode, n, type, offset, copies) { count(mode, n, copies); drawElementsInstanced.call(this, mode, n, type, offset, copies); };
gl.drawArraysInstanced = function (mode, first, n, copies) { count(mode, n, copies); drawArraysInstanced.call(this, mode, first, n, copies); };

let nextId = 100;
const food = (ingredient, place, prep, rot = 0) => ({ id: nextId++, ingredient, place, prep, rot });
const on = (id) => ({ in: 'station', id });
const heat = (value) => ({ stage: 'heating', heat: value });
const person = (kind, phase, extra = {}) => {
  const seat = 'seat' in phase ? SEATS[phase.seat] : undefined;
  const at = extra.at ?? seat?.stool ?? { x: 0, z: 0 };
  return { id: extra.id ?? nextId++, kind, wants: extra.wants ?? 'meat', at, phase };
};
/** `won` nights are behind the player, and the last open one is played. */
const begin = (seed, preset, won = 10) => startShift(seed, setUp({ settings: PRESETS[preset], night: Math.min(9, won), won, spots: {} }));
const start = begin(1, 'Normal');
const at = (x, z, look = [0, 1], v = [0, 0]) =>
  ({ ...start.chef, at: { x, z }, facing: { x: look[0], z: look[1] }, velocity: { x: v[0], z: v[1] } });
const slices = (poisonous) => ({ stage: 'sliced', poisonous });

/** The chef with one thing of the kitchen in his arms. */
const carrying = (id, { chef, hand }) => ({
  chef, layout: start.layout.filter((placed) => placed.id !== id), hand: { ...hand, held: start.layout.find((placed) => placed.id === id) },
});

const SCENES = {
  build: carrying('turbo-0', { chef: at(0, 1, [0, 1]), hand: { at: { col: 6, row: 5 }, problem: null } }),
  aside: carrying('stove-0', { chef: at(0.4, -0.6, [1, 0], [3, 0]), hand: { at: { col: 8, row: 1 }, problem: null } }),
  blocked: carrying('board-0', { chef: at(0.35, -0.7, [0, -1]), hand: { at: { col: 7, row: 0 }, problem: 'counter' } }),
  empty: { chef: at(0, 1) },
  foods: {
    chef: at(-3.4, 1.4),
    foods: [
      food('meat', on('stove-0'), heat(0.5)), food('fish', on('stove-1'), heat(1.2)), food('meat', on('stove-2'), heat(1.7)),
      food('mushroom', on('board-0'), { stage: 'whole', chopsLeft: 2 }), food('mushroom', on('block-0'), slices(false)),
      food('meat', on('table-0'), heat(1)), food('fish', on('table-1'), heat(2)), food('meat', on('table-2'), heat(1), 1), food('mushroom', on('compost-0'), slices(true)),
      food('fish', { in: 'floor', at: { x: 0.6, z: 1.7 } }, heat(1), 1), food('meat', { in: 'floor', at: { x: 1.2, z: 1.7 } }, heat(0)),
    ],
  },
  busy: {
    chef: at(-0.6, -1.1, [1, 0], [4, 0.6]),
    customers: [
      person('human', { is: 'seated', seat: 0, patience: 0.9 }, { id: 3, wants: 'meat' }), person('human', { is: 'seated', seat: 1, patience: 0.5 }, { id: 4, wants: 'fish' }),
      person('zombie', { is: 'seated', seat: 2, patience: 0.2 }, { id: 7 }), person('human', { is: 'seated', seat: 3, patience: 0.7 }, { id: 5, wants: 'mushroom' }),
      person('zombie', { is: 'loose' }, { id: 6, at: { x: 2.4, z: 1.4 } }), person('zombie', { is: 'loose' }, { id: 8, at: { x: 3, z: -1 } }),
    ],
    foods: [
      food('meat', { in: 'hand' }, heat(1.1)), food('fish', on('stove-1'), heat(0.6)), food('meat', on('stove-0'), heat(1.7)), food('meat', on('stove-2'), heat(2)),
      food('mushroom', on('board-0'), { stage: 'whole', chopsLeft: 2 }), food('fish', on('table-1'), heat(2)), food('meat', on('table-2'), heat(1), 1), food('mushroom', on('compost-0'), slices(true)),
    ],
  },
  steer: { chef: at(-0.4, 1.5, [0.7, -0.7], [4.9, 0]) },
  away: { chef: at(-0.4, 1.5, [-0.7, -0.7], [0, -4.9]), foods: [food('fish', { in: 'hand' }, heat(1.1))] },
  hurt: { chef: { ...at(0.4, 1.5, [-1, 0], [-4.9, 0]), pressing: true } },
  guests: {
    chef: at(-2.1, 0.2, [-1, 0]),
    customers: [
      person('human', { is: 'seated', seat: 0, patience: 0.9 }, { id: 3 }), person('human', { is: 'turning', seat: 1, left: 0.9 }, { id: 4 }),
      person('human', { is: 'seated', seat: 2, patience: 0.8 }, { id: 5, wants: 'mushroom' }), person('zombie', { is: 'seated', seat: 3, patience: 0.8 }, { id: 9 }),
    ],
  },
};

const view = await createView(canvas, () => {});
const frame = () => new Promise((done) => requestAnimationFrame(done));
let state = start;

/** 16 ms keeps the quality where it is, 40 lowers it a step every 90 frames, 8 raises it. */
let frameMs = 16;
/** Shown with the next picture. */
let events = [];
/** Set while the kitchen is rearranged. */
let hand = null;
function draw(prev, next) {
  drawn.calls = drawn.triangles = 0;
  view.draw({ prev, next, alpha: 1, events, frameMs, hand });
  events = [];
}
/** Lets the poses settle at a tiny size, then draws once at full size. */
async function settle(moments, frames) {
  Object.assign(canvas.style, { width: '80px', height: '45px' });
  await frame();
  await frame();
  let pair = moments();
  for (let i = 0; i < frames; i++) {
    draw(...pair);
    pair = moments();
    if (i % 10 === 9) await frame();
  }
  Object.assign(canvas.style, { width: '', height: '' });
  await frame();
  await frame();
  draw(...pair);
}

const api = {
  /** Moves the automatic quality down (steps < 0) or up (steps > 0) by pretending to be slow or fast. */
  async quality(steps) {
    const still = { ...start, tick: state.tick };
    frameMs = steps < 0 ? 40 : 8;
    await settle(() => [still, still], 90 * Math.abs(steps));
    frameMs = 16;
    await settle(() => [still, still], 90);
  },
  scenes: Object.keys(SCENES),
  async pose(name, seconds = 1.5) {
    hand = SCENES[name].hand ?? null;
    draw(start, start); // the clock goes back, so the people of the last picture go
    let tick = start.tick + 1000;
    await settle(() => {
      const prev = { ...start, ...SCENES[name], tick };
      tick += 2;
      state = { ...prev, tick };
      return [prev, state];
    }, Math.round(seconds * 30));
    return { ...drawn };
  },
  /** Plays a shift with a bot up to `seconds` and shows that moment. */
  async play(preset, seconds, seed = 1, bot = 'cook', won = 10) {
    hand = null;
    draw(start, start);
    state = begin(seed, preset, won);
    const next = () => {
      const before = state;
      const played = step(state, BOTS[bot](state));
      state = played.state;
      events.push(...played.events);
      return [before, state];
    };
    while (state.tick < (seconds - 2) * 60) next();
    await settle(() => { next(); return next(); }, 60);
    return { ...drawn, chef: state.chef.at, customers: state.customers, foods: state.foods };
  },
};
Object.assign(window, { look: api });
