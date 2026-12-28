import { PRESET_NAMES, PRESETS, SETTING_IDS, SLIDERS, type SettingId, type Settings } from '../data/difficulty.ts';
import type { GameState, Result } from '../game/index.ts';
import type { Session } from '../session/index.ts';
import type { UiActions } from './model.ts';

const RESULT_TITLE: Readonly<Record<Result, string>> = {
  survived: 'You survived the night shift',
  eaten: 'You got eaten',
  closed: 'The health inspector shut you down',
};

const samePreset = (a: Settings, b: Settings): boolean => SETTING_IDS.every((id) => a[id] === b[id]);

interface Tuning { readonly settings: Settings; readonly tune: UiActions['tune'] }

function Slider({ id, settings, tune }: Tuning & { id: SettingId }) {
  const { label, unit, ...range } = SLIDERS[id];
  return (
    <label>
      <span>{label}</span> <output>{settings[id]} {unit}</output>
      <input type="range" {...range} value={settings[id]} onChange={(e) => tune({ ...settings, [id]: e.target.valueAsNumber })} />
    </label>
  );
}

function Difficulty({ settings, tune }: Tuning) {
  return (
    <section aria-label="Difficulty">
      <div className="presets">
        {PRESET_NAMES.map((name) => (
          <button key={name} type="button" aria-pressed={samePreset(settings, PRESETS[name])} onClick={() => tune(PRESETS[name])}>
            {name}
          </button>
        ))}
      </div>
      <details>
        <summary>Tune it yourself</summary>
        {SETTING_IDS.map((id) => <Slider key={id} id={id} settings={settings} tune={tune} />)}
      </details>
    </section>
  );
}

function HowToPlay() {
  return (
    <>
      <p>You are the rat in the chef’s hat. Pull his hair to steer him.</p>
      <ul>
        <li><b>Humans</b> want what they ordered, cooked right. Bad food turns them into zombies.</li>
        <li><b>Zombies</b> want it burnt, rotten or poisonous. Make them wait and they bite.</li>
        <li><b>Throw it.</b> Steak onto the stove, dinner across the room, rubbish at a zombie. Just face the target.</li>
        <li><b>Hordes</b> burst in three times a night. Save rotten food for them.</li>
      </ul>
      <p className="keys keyboard"><kbd>WASD</kbd> or arrows to steer, <kbd>Space</kbd> to use your hands, <kbd>Esc</kbd> to pause.</p>
      <p className="keys touch">Drag on the left to steer. Tap on the right to use your hands.</p>
    </>
  );
}

function Results({ score, newBest }: { score: GameState['score']; newBest: boolean }) {
  return (
    <dl>
      <div><dt>{newBest ? 'Coins, a new best' : 'Coins'}</dt><dd>{score.coins}</dd></div>
      <div><dt>Fed</dt><dd>{score.fed}</dd></div>
      <div><dt>Best streak</dt><dd>{score.bestStreak}</dd></div>
      <div><dt>Turned</dt><dd>{score.turned}</dd></div>
      <div><dt>Bites</dt><dd>{score.bites}</dd></div>
    </dl>
  );
}

const HEADING = { menu: 'Rotten Diner', paused: 'Paused' } as const;

function Buttons({ session: { phase, save }, actions }: { session: Session; actions: UiActions }) {
  const isPaused = phase === 'paused';
  return (
    <div className="go">
      {isPaused && <button type="button" className="primary" onClick={actions.togglePause}>Resume</button>}
      <button type="button" className={isPaused ? '' : 'primary'} onClick={actions.start}>
        {phase === 'menu' ? 'Open the diner' : 'Start a new shift'}
      </button>
      <button type="button" onClick={actions.toggleMute}>Turn sound {save.muted ? 'on' : 'off'}</button>
    </div>
  );
}

export function Menu({ session, fps, actions }: { session: Session; fps: number; actions: UiActions }) {
  const { phase, next: state, newBest, save: { settings, best } } = session;
  if (phase === 'playing') return null;
  return (
    <main className="menu">
      <h1>{phase === 'over' ? RESULT_TITLE[state.result ?? 'survived'] : HEADING[phase]}</h1>
      {phase === 'over' ? <Results score={state.score} newBest={newBest} /> : <HowToPlay />}
      <Buttons session={session} actions={actions} />
      <Difficulty settings={settings} tune={actions.tune} />
      {best > 0 && <p className="best">Best shift {best} coins</p>}
      {phase === 'paused' && <p className="best">Running at {fps} pictures a second</p>}
    </main>
  );
}
