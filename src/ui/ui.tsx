import type { MouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { PRESET_NAMES, PRESETS, SETTING_IDS, SLIDERS, type Settings } from '../data/difficulty.ts';
import { INGREDIENTS } from '../data/ingredients.ts';
import { intentOf, qualityOf, secondsLeft, type GameState, type Intent, type Result } from '../game/index.ts';

/** Everything the screen shows. The app owns it, React only draws it. */
interface UiModel {
  readonly state: GameState;
  readonly paused: boolean;
  readonly started: boolean;
  readonly settings: Settings;
  readonly best: number;
}
interface UiActions {
  readonly start: () => void;
  readonly togglePause: () => void;
  readonly tune: (settings: Settings) => void;
}

const INTENT_LABEL: Readonly<Record<Intent['do'], string>> = {
  grab: 'Grab', take: 'Pick up', chop: 'Chop', put: 'Put down', serve: 'Serve', bin: 'Bin it', drop: 'Drop',
};
const RESULT_TITLE: Readonly<Record<Result, string>> = {
  survived: 'You survived the night shift',
  eaten: 'You got eaten',
  closed: 'The health inspector shut you down',
};

function Hud({ state }: { state: GameState }) {
  const { score } = state;
  const held = state.foods.find((f) => f.place.in === 'hand');
  const intent = intentOf(state);
  return (
    <header>
      <span>Coins {score.coins}</span> <span>Reputation {score.reputation}</span> <span>Lives {score.lives}</span>{' '}
      <span>Time {Math.ceil(secondsLeft(state))}s</span>{' '}
      <span>{held && `Holding ${qualityOf(held)} ${INGREDIENTS[held.ingredient].label.toLowerCase()}`}</span>{' '}
      <b>{intent && INTENT_LABEL[intent.do]}</b>
    </header>
  );
}

function DifficultyPanel({ settings, tune }: { settings: Settings; tune: UiActions['tune'] }) {
  return (
    <fieldset>
      <legend>Difficulty</legend>
      {PRESET_NAMES.map((name) => (
        <button key={name} onClick={() => tune(PRESETS[name])}>{name}</button>
      ))}
      {SETTING_IDS.map((id) => {
        const { label, unit, ...range } = SLIDERS[id];
        const change = (value: string): void => tune({ ...settings, [id]: Number(value) });
        return (
          <label key={id}>
            {label}: {settings[id]} {unit}
            <input type="range" {...range} value={settings[id]} onChange={(e) => change(e.target.value)} />
          </label>
        );
      })}
    </fieldset>
  );
}

function Screen({ model, actions }: { model: UiModel; actions: UiActions }) {
  const { state, paused, started, settings, best } = model;
  const playing = started && !state.result;
  const pause = (e: MouseEvent<HTMLButtonElement>): void => {
    e.currentTarget.blur(); // otherwise Space, the action key, would press this button again
    actions.togglePause();
  };
  return (
    <>
      {started && <Hud state={state} />}
      {playing && <button onClick={pause}>{paused ? 'Resume' : 'Pause'}</button>}
      {(!playing || paused) && (
        <main>
          <h1>{state.result ? RESULT_TITLE[state.result] : 'Rotten Diner'}</h1>
          <p>Best {best} coins</p>
          {!playing && <button onClick={actions.start}>{started ? 'Play again' : 'Start shift'}</button>}
          <DifficultyPanel settings={settings} tune={actions.tune} />
        </main>
      )}
    </>
  );
}

export function createUi(host: HTMLElement, actions: UiActions): (model: UiModel) => void {
  const root = createRoot(host);
  return (model) => root.render(<Screen model={model} actions={actions} />);
}
