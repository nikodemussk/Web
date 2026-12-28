import { PRESET_NAMES, PRESETS, SETTING_IDS, SLIDERS, type SettingId, type Settings } from '../data/difficulty.ts';
import type { Result } from '../game/index.ts';
import { NIGHTS } from '../data/nights.ts';
import { followingNight, wonNights, type Session } from '../session/index.ts';
import type { UiActions } from './model.ts';
import { Goals, News, Nights, Stars } from './nights.tsx';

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

function HowToPlay({ isNew }: { isNew: boolean }) {
  return (
    <details open={isNew}>
      <summary>How to play</summary>
      <p>You are the rat in the chef’s hat. Pull his hair to steer him.</p>
      <ul>
        <li><b>Humans</b> want what they ordered, cooked right. Bad food turns them into zombies.</li>
        <li><b>Zombies</b> want it burnt, rotten or poisonous. Make them wait and they bite.</li>
        <li><b>Throw it.</b> Steak onto the stove, dinner across the room, rubbish at a zombie. Just face the target.</li>
        <li><b>Hordes</b> burst through the door. Save rotten food for them.</li>
      </ul>
      <p className="keys keyboard"><kbd>WASD</kbd> or arrows to steer, <kbd>Space</kbd> to use your hands, <kbd>Esc</kbd> to pause.</p>
      <p className="keys touch">Drag on the left to steer. Tap on the right to use your hands.</p>
    </details>
  );
}

function Results({ session }: { session: Session }) {
  const { next: { score }, outcome } = session;
  return (
    <>
      <p className="verdict"><Stars count={outcome?.stars ?? 0} /></p>
      <Goals session={session} />
      <dl>
        <div><dt>{outcome?.isBest ? 'Coins, a new best' : 'Coins'}</dt><dd>{score.coins}</dd></div>
        <div><dt>Fed</dt><dd>{score.fed}</dd></div>
        <div><dt>Best streak</dt><dd>{score.bestStreak}</dd></div>
        <div><dt>Turned</dt><dd>{score.turned}</dd></div>
        <div><dt>Bites</dt><dd>{score.bites}</dd></div>
      </dl>
    </>
  );
}

function titleOf({ phase, next: { result }, outcome }: Session): string {
  if (phase === 'paused') return 'Paused';
  if (phase !== 'over') return 'Rotten Diner';
  return result === 'survived' && !outcome?.stars ? 'You survived, but earned too little' : RESULT_TITLE[result ?? 'survived'];
}

/** The one thing the player most likely wants to do next. */
function MainButton({ session, actions }: { session: Session; actions: UiActions }) {
  if (session.phase === 'paused') return <button type="button" className="primary" onClick={actions.togglePause}>Resume</button>;
  const night = followingNight(session);
  const label = session.phase === 'over' && night === session.night ? 'Try again' : `Open night ${night + 1}`;
  return <button type="button" className="primary" onClick={() => actions.play(night)}>{label}</button>;
}

function Buttons({ session, actions }: { session: Session; actions: UiActions }) {
  const { phase, save: { muted } } = session;
  return (
    <div className="go">
      <MainButton session={session} actions={actions} />
      {phase !== 'paused' && <button type="button" onClick={actions.openKitchen}>Arrange the kitchen</button>}
      {phase !== 'menu' && <button type="button" onClick={actions.backToMenu}>{phase === 'paused' ? 'Give up' : 'All nights'}</button>}
      <button type="button" onClick={actions.toggleMute}>Turn sound {muted ? 'on' : 'off'}</button>
    </div>
  );
}

export function Menu({ session, fps, actions }: { session: Session; fps: number; actions: UiActions }) {
  const { phase, save: { settings, records } } = session;
  if (phase === 'playing' || phase === 'kitchen') return null;
  const won = wonNights(records);
  return (
    <main className="menu">
      <h1>{titleOf(session)}</h1>
      {phase === 'over' && <><Results session={session} /><News session={session} /></>}
      {phase === 'menu' && <Nights session={session} choose={actions.choose} />}
      <Buttons session={session} actions={actions} />
      {won === NIGHTS.length && phase === 'menu' && <p>You won every night. The guests, dead or alive, thank you.</p>}
      {phase !== 'over' && <HowToPlay isNew={won === 0} />}
      <Difficulty settings={settings} tune={actions.tune} />
      {phase === 'paused' && <p className="quiet">Running at {fps} pictures a second</p>}
    </main>
  );
}
