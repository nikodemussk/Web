import { createAudio } from '../audio/audio.ts';
import { BOTS } from '../bot/index.ts';
import type { GameEvent } from '../game/index.ts';
import type { SkillId } from '../data/skills.ts';
import { createHandInput } from '../input/hand.ts';
import { createInput } from '../input/input.ts';
import { load, store } from '../save/save.ts';
import {
  advance, backToMenu, chooseNight, isRunning, openKitchen, openMenu, pause, rearrange, resetKitchen, startPlaying, toggleMute, togglePause,
  tune, type Session,
} from '../session/index.ts';
import { createUi } from '../ui/ui.tsx';
import { createView, type View } from '../view/view.ts';
import { createClock } from './clock.ts';
import { createMeter, holdFor } from './pace.ts';

/** Ten screen updates a second are enough for numbers. The 3D view draws every frame. */
const STEPS_PER_UI_UPDATE = 6;

const canvas = document.querySelector('canvas');
const host = document.getElementById('ui');
if (!canvas || !host) throw new Error('index.html must hold a <canvas> and an element with id "ui"');

let session = openMenu(load(() => localStorage), Date.now());
let fps = 0;
/** The skill buttons exist before the input does. */
let useSkill: (skill: SkillId) => void = () => {};
const audio = createAudio();
const renderUi = createUi(host, {
  play: (night) => act((now) => startPlaying(chooseNight(now, night), Date.now())),
  choose: (night) => act((now) => chooseNight(now, night)),
  openKitchen: () => act(openKitchen),
  resetKitchen: () => act(resetKitchen),
  backToMenu: () => act((now) => backToMenu(now, Date.now())),
  useSkill: (skill) => useSkill(skill),
  togglePause: () => act(togglePause),
  toggleMute: () => act(toggleMute),
  tune: (settings) => act((now) => tune(now, settings)),
});

function change(next: Session): void {
  if (next.save !== session.save) store(() => localStorage, next.save);
  session = next;
}

/** Does what the player asked for and shows it at once, even while time stands still. */
function act(update: (session: Session) => Session): void {
  audio.unlock();
  change(update(session));
  refresh();
}

function refresh(): void {
  audio.setMuted(session.save.muted);
  audio.follow(session.phase === 'playing' ? session.next : null);
  renderUi({ screen: 'game', session, fps });
}

/** Escape: pauses a shift. In the kitchen it brings back what the chef carries, or leaves when he carries nothing. */
function escape(): void {
  if (session.phase !== 'kitchen') return act(togglePause);
  act((now) => (now.hand.held ? rearrange(now, { do: 'cancel' }) : backToMenu(now, Date.now())));
}

function run(view: View, surface: HTMLCanvasElement): void {
  const input = createInput(surface, { pause: escape, isOn: () => session.phase === 'playing' });
  useSkill = input.use;
  createHandInput(surface, { aim: view.aim, move: (move) => session.phase === 'kitchen' && act((now) => rearrange(now, move)) });
  const clock = createClock();
  const meter = createMeter();
  let last = performance.now();
  let hold = 0;
  let events: readonly GameEvent[] = [];

  const playStep = (): void => {
    const pressed = input.sample();
    const played = advance(session, session.phase === 'menu' ? BOTS.cook(session.next) : pressed);
    change(played.session);
    audio.play(played.events);
    events = [...events, ...played.events];
    if (session.phase === 'over' || session.next.tick % STEPS_PER_UI_UPDATE === 0) refresh();
  };
  const frame = (now: number): void => {
    const frameMs = now - last;
    last = now;
    fps = meter(frameMs);
    const { steps, alpha } = clock(isRunning(session) && hold <= 0 ? frameMs : 0);
    hold = Math.max(0, hold - frameMs);
    for (let i = 0; i < steps; i++) playStep();
    hold = Math.max(hold, holdFor(events));
    view.draw({ prev: session.prev, next: session.next, alpha, events, frameMs, hand: session.phase === 'kitchen' ? session.hand : null });
    events = [];
    requestAnimationFrame(frame);
  };
  document.addEventListener('visibilitychange', () => document.hidden && act(pause));
  refresh();
  requestAnimationFrame(frame);
}

renderUi({ screen: 'loading', share: 0 });
createView(canvas, (share) => renderUi({ screen: 'loading', share })).then(
  (view) => run(view, canvas),
  (error: unknown) => {
    console.error(error);
    renderUi({ screen: 'failed', reason: 'This game needs WebGL 2. Try a current browser, or reload the page.' });
  },
);
