import type { Settings } from '../data/difficulty.ts';
import { NIGHTS } from '../data/nights.ts';
import { STEPS_PER_SECOND } from '../data/rules.ts';
import {
  goalsOf, retune, setUp, startShift, step, type GameEvent, type GameState, type Input, type Spots,
} from '../game/index.ts';
import { direct, EMPTY_HAND, spotsNow, work, type Hand, type HandMove } from './build.ts';
import { noticeFor } from './notices.ts';
import { isOpenNight, nextNight, wonNights, withRecord, type NightRecord } from './progress.ts';

export type { Aim, Hand, HandMove } from './build.ts';
export { isOpenNight, newsAfter, nextNight, wonNights, type NightRecord } from './progress.ts';

/** `kitchen` is where the player moves the furniture. */
type Phase = 'menu' | 'kitchen' | 'playing' | 'paused' | 'over';

/** What the browser remembers between visits. */
export interface Save {
  readonly settings: Settings;
  /** The best of every night played so far. */
  readonly records: readonly NightRecord[];
  readonly spots: Spots;
  readonly muted: boolean;
}

interface Notice { readonly text: string; readonly until: number }
/** How the last night ended. */
interface Outcome { readonly stars: number; readonly isBest: boolean; readonly wonBefore: number }

/** Everything about this visit: which screen is up, the shift in play and what is remembered. */
export interface Session {
  readonly phase: Phase;
  /** The night that is chosen or in play. */
  readonly night: number;
  /** The last two states, so the view can draw in between. */
  readonly prev: GameState;
  readonly next: GameState;
  readonly save: Save;
  readonly hand: Hand;
  readonly outcome: Outcome | null;
  readonly notice: Notice | null;
}

const NOTICE_SECONDS = 4;
const TOGGLED: Readonly<Record<Phase, Phase>> =
  { menu: 'menu', kitchen: 'kitchen', playing: 'paused', paused: 'playing', over: 'over' };

function open(phase: Phase, { save, night }: Pick<Session, 'save' | 'night'>, seed: number): Session {
  const { settings, spots, records } = save;
  const state = startShift(seed, setUp({ settings, spots, night, won: wonNights(records) }));
  return { phase, night, prev: state, next: state, save, hand: EMPTY_HAND, outcome: null, notice: null };
}

export const openMenu = (save: Save, seed: number): Session => open('menu', { save, night: nextNight(save.records) }, seed);
export const backToMenu = (session: Session, seed: number): Session => open('menu', session, seed);
export const startPlaying = (session: Session, seed: number): Session => open('playing', session, seed);
/** Closed nights cannot be chosen. */
export const chooseNight = (session: Session, night: number): Session =>
  isOpenNight(session.save.records, night) ? { ...session, night } : session;
export const togglePause = (session: Session): Session => ({ ...session, phase: TOGGLED[session.phase] });
export const toggleMute = (session: Session): Session =>
  ({ ...session, save: { ...session.save, muted: !session.save.muted } });

/** For when the player looks away. Never resumes. */
export const pause = (session: Session): Session => (session.phase === 'playing' ? togglePause(session) : session);

/** Whether time runs. It also runs behind the menu, where the kitchen shows itself off. */
export const isRunning = ({ phase }: Session): boolean => phase === 'menu' || phase === 'kitchen' || phase === 'playing';

export function tune(session: Session, settings: Settings): Session {
  const save = { ...session.save, settings };
  if (session.phase === 'over') return { ...session, save };
  const next = retune(session.next, settings);
  return { ...session, save, prev: next, next };
}

/** The night after a won one, or the same again. */
export const followingNight = ({ night, outcome }: Session): number =>
  outcome && outcome.stars > 0 ? Math.min(NIGHTS.length - 1, night + 1) : night;

/** Closes the diner so the player can move things. Uses the seed of the last shift: nobody comes in anyway. */
export const openKitchen = (session: Session): Session =>
  open('kitchen', { save: session.save, night: followingNight(session) }, session.next.rng);
export const resetKitchen = (session: Session): Session => openKitchen({ ...session, save: { ...session.save, spots: {} } });

/** Points at something in the kitchen, for the chef to bring or to put his load there. */
export const rearrange = (session: Session, move: HandMove): Session =>
  session.phase === 'kitchen' ? { ...session, hand: direct({ hand: session.hand, state: session.next }, move) } : session;

function workStep(session: Session, input: Input): { session: Session; events: readonly GameEvent[] } {
  const { hand, state, events } = work({ hand: session.hand, state: session.next }, input);
  const spots = events.length > 0 ? { ...session.save.spots, ...spotsNow({ hand, state }) } : session.save.spots;
  const save = spots === session.save.spots ? session.save : { ...session.save, spots };
  return { session: { ...session, prev: session.next, next: state, hand, save }, events };
}

/** Plays one step. The events are what the player should hear: none from behind the menu. */
export function advance(session: Session, input: Input): { session: Session; events: readonly GameEvent[] } {
  switch (session.phase) {
    case 'menu': return { session: demoStep(session, input), events: [] };
    case 'playing': return playStep(session, input);
    case 'kitchen': return workStep(session, input);
    case 'paused':
    case 'over': return { session, events: [] };
  }
}

function demoStep(session: Session, input: Input): Session {
  const { state } = step(session.next, input);
  if (state.result) return backToMenu(session, state.rng);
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

/** Only a survived night counts. */
function finish(session: Session): Session {
  const { save, night, next: { result, score: { coins } } } = session;
  const wonBefore = wonNights(save.records);
  if (result !== 'survived') return { ...session, phase: 'over', outcome: { stars: 0, isBest: false, wonBefore } };
  const stars = goalsOf(night, save.settings).filter((goal) => coins >= goal).length;
  const isBest = coins > (save.records[night]?.coins ?? 0);
  const records = withRecord(save.records, night, { stars, coins });
  return { ...session, phase: 'over', outcome: { stars, isBest, wonBefore }, save: { ...save, records } };
}
