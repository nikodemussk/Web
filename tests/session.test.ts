import { describe, expect, it } from 'vitest';
import { BOTS } from '../src/bot/index.ts';
import { PRESETS } from '../src/data/difficulty.ts';
import { advance, isRunning, openMenu, pause, startPlaying, toggleMute, togglePause, tune, type Save, type Session } from '../src/session/index.ts';
import { guest, scene } from './helpers.ts';

const SAVE: Save = { settings: PRESETS.Normal, best: 10, muted: false };
const playing = (): Session => startPlaying(openMenu(SAVE, 1), 2);
const withState = (next: Session['next'], save = SAVE): Session => ({ ...playing(), prev: next, next, save });

function runFor(session: Session, steps: number, player: (typeof BOTS)[keyof typeof BOTS] = BOTS.idle) {
  const heard: string[] = [];
  for (let i = 0; i < steps; i++) {
    const played = advance(session, player(session.next));
    session = played.session;
    heard.push(...played.events.map((e) => e.type));
  }
  return { session, heard };
}

describe('the menu', () => {
  it('runs in silence, and opens a new shift when that one ends', () => {
    const short = openMenu({ ...SAVE, settings: { ...PRESETS.Normal, shift: 90 } }, 1);
    const later = runFor(short, 60 * 60, BOTS.cook);
    expect(later.heard).toEqual([]);
    expect(later.session.next.score.fed).toBeGreaterThan(0);
    const reopened = runFor(later.session, 60 * 40, BOTS.cook).session;
    expect(reopened.phase).toBe('menu');
    expect(reopened.next.tick).toBeLessThan(60 * 11);
    expect(reopened.save.best).toBe(10);
  });
});

describe('pausing', () => {
  it('stops time and goes on from the same moment', () => {
    const before = runFor(playing(), 30).session;
    const paused = togglePause(before);
    expect(isRunning(paused)).toBe(false);
    expect(runFor(paused, 30).session).toEqual(paused);
    expect(togglePause(paused)).toEqual(before);
  });

  it('looking away pauses a shift but never resumes one, and leaves the menu alone', () => {
    expect(pause(playing()).phase).toBe('paused');
    expect(pause(pause(playing())).phase).toBe('paused');
    expect(pause(openMenu(SAVE, 1)).phase).toBe('menu');
  });
});

describe('the end of a shift', () => {
  const ending = (coins: number) => runFor(withState(scene((s) => {
    s.score.coins = coins;
    s.tick = PRESETS.Normal.shift * 60 - 1;
  })), 1).session;

  it('remembers a better score and says so', () => {
    expect(ending(11)).toMatchObject({ phase: 'over', newBest: true, save: { best: 11 } });
    expect(ending(10)).toMatchObject({ phase: 'over', newBest: false, save: { best: 10 } });
  });

  it('keeps the result on screen until the player starts again', () => {
    const over = ending(11);
    expect(togglePause(over).phase).toBe('over');
    expect(tune(over, PRESETS.Chill).next).toBe(over.next);
    expect(startPlaying(tune(over, PRESETS.Chill), 5)).toMatchObject({ phase: 'playing', newBest: false, next: { tick: 0, settings: PRESETS.Chill } });
  });
});

describe('choices', () => {
  it('a slider changes the running shift and is remembered', () => {
    const tuned = tune(playing(), PRESETS.Nightmare);
    expect(tuned).toMatchObject({ save: { settings: PRESETS.Nightmare }, next: { settings: PRESETS.Nightmare } });
  });

  it('sound can be turned off and on', () => {
    expect(toggleMute(playing()).save.muted).toBe(true);
    expect(toggleMute(toggleMute(playing())).save).toEqual(SAVE);
  });
});

describe('notices', () => {
  it('explain what happened for 4 seconds', () => {
    const angry = withState(scene((s) => (s.customers = [guest('human', 0, 0.0001)])));
    const { session } = runFor(angry, 1);
    expect(session.notice?.text).toMatch(/tired of waiting/);
    expect(runFor(session, 60 * 3.9).session.notice).not.toBeNull();
    expect(runFor(session, 60 * 4.1).session.notice).toBeNull();
  });
});
