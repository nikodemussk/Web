import type { Settings } from '../data/difficulty.ts';
import { STEPS_PER_SECOND } from '../data/rules.ts';
import { retune, startShift, step, type GameEvent, type GameState, type Input } from '../game/index.ts';
import { noticeFor } from './notices.ts';

type Phase = 'menu' | 'playing' | 'paused' | 'over';

/** What the browser remembers between visits. */
export interface Save {
  readonly settings: Settings;
  readonly best: number;
  readonly muted: boolean;
}

interface Notice { readonly text: string; readonly until: number }

/** Everything about this visit: which screen is up, the shift in play and what is remembered. */
export interface Session {
  readonly phase: Phase;
  /** The last two states, so the view can draw in between. */
  readonly prev: GameState;
  readonly next: GameState;
  readonly save: Save;
  readonly newBest: boolean;
  readonly notice: Notice | null;
}

const NOTICE_SECONDS = 4;
const TOGGLED: Readonly<Record<Phase, Phase>> = { menu: 'menu', playing: 'paused', paused: 'playing', over: 'over' };

function open(phase: Phase, save: Save, seed: number): Session {
  const state = startShift(seed, save.settings);
  return { phase, prev: state, next: state, save, newBest: false, notice: null };
}

export const openMenu = (save: Save, seed: number): Session => open('menu', save, seed);
export const startPlaying = ({ save }: Session, seed: number): Session => open('playing', save, seed);
export const togglePause = (session: Session): Session => ({ ...session, phase: TOGGLED[session.phase] });
export const toggleMute = (session: Session): Session =>
  ({ ...session, save: { ...session.save, muted: !session.save.muted } });

/** For when the player looks away. Never resumes. */
export const pause = (session: Session): Session => (session.phase === 'playing' ? togglePause(session) : session);

/** Whether time runs. It also runs behind the menu, where the kitchen shows itself off. */
export const isRunning = ({ phase }: Session): boolean => phase === 'menu' || phase === 'playing';

export function tune(session: Session, settings: Settings): Session {
  const save = { ...session.save, settings };
  if (session.phase === 'over') return { ...session, save };
  const next = retune(session.next, settings);
  return { ...session, save, prev: next, next };
}

/** Plays one step. The events are what the player should hear: none from behind the menu. */
export function advance(session: Session, input: Input): { session: Session; events: readonly GameEvent[] } {
  switch (session.phase) {
    case 'menu': return { session: demoStep(session, input), events: [] };
    case 'playing': return playStep(session, input);
    case 'paused':
    case 'over': return { session, events: [] };
  }
}

function demoStep(session: Session, input: Input): Session {
  const { state } = step(session.next, input);
  if (state.result) return openMenu(session.save, state.rng);
  return { ...session, prev: session.next, next: state };
}

function playStep(session: Session, input: Input): { session: Session; events: readonly GameEvent[] } {
  const { state, events } = step(session.next, input);
  const played: Session = { ...session, prev: session.next, next: state, notice: latestNotice(session, state, events) };
  return { session: state.result ? finish(played) : played, events };
}

function latestNotice({ notice }: Session, { tick }: GameState, events: readonly GameEvent[]): Notice | null {
  const text = events.map(noticeFor).filter((line) => line !== null).at(-1);
  if (text) return { text, until: tick + NOTICE_SECONDS * STEPS_PER_SECOND };
  return notice && tick < notice.until ? notice : null;
}

function finish(session: Session): Session {
  const { coins } = session.next.score;
  const newBest = coins > session.save.best;
  const save = newBest ? { ...session.save, best: coins } : session.save;
  return { ...session, phase: 'over', newBest, save };
}
