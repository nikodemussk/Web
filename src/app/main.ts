import { createAudio } from '../audio/audio.ts';
import type { Settings } from '../data/difficulty.ts';
import { retune, startShift, step } from '../game/index.ts';
import { createInput } from '../input/input.ts';
import { load, store, type Save } from '../save/save.ts';
import { createUi } from '../ui/ui.tsx';
import { createView } from '../view/view.ts';
import { createClock } from './clock.ts';

const canvas = document.querySelector('canvas');
const host = document.getElementById('ui');
if (!canvas || !host) throw new Error('index.html must hold a <canvas> and an element with id "ui"');

/** Ten screen updates a second are enough for numbers. The 3D view draws every frame. */
const STEPS_PER_UI_UPDATE = 6;

let save: Save = load(() => localStorage);
let state = startShift(0, save.settings);
let previous = state;
let started = false;
let paused = false;

const view = createView(canvas);
const audio = createAudio();
const input = createInput(canvas);
const clock = createClock();
const renderUi = createUi(host, { start, togglePause, tune });

function refreshUi(): void {
  renderUi({ state, paused, started, settings: save.settings, best: save.best });
}

function start(): void {
  audio.unlock();
  previous = state = startShift(Date.now(), save.settings);
  started = true;
  paused = false;
  refreshUi();
}

function togglePause(): void {
  paused = !paused;
  refreshUi();
}

function tune(settings: Settings): void {
  save = { ...save, settings };
  store(() => localStorage, save);
  previous = state = retune(state, settings);
  refreshUi();
}

function advance(): void {
  const next = step(state, input.sample());
  previous = state;
  state = next.state;
  audio.play(next.events);
  if (state.result && state.score.coins > save.best) {
    save = { ...save, best: state.score.coins };
    store(() => localStorage, save);
  }
  if (state.result || state.tick % STEPS_PER_UI_UPDATE === 0) refreshUi();
}

let last = performance.now();
function frame(now: number): void {
  const frameMs = now - last;
  last = now;
  const running = started && !paused && !state.result;
  const { steps, alpha } = clock(running ? frameMs : 0);
  for (let i = 0; i < steps; i++) advance();
  view.draw({ prev: previous, next: state, alpha, frameMs });
  requestAnimationFrame(frame);
}
refreshUi();
requestAnimationFrame(frame);
