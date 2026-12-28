import { INGREDIENTS } from '../data/ingredients.ts';
import { RULES } from '../data/rules.ts';
import { intentOf, multiplierOf, qualityOf, secondsLeft, type GameState, type Intent } from '../game/index.ts';
import type { Session } from '../session/index.ts';
import type { UiActions } from './model.ts';

const INTENT_LABEL: Readonly<Record<Intent['do'], string>> = {
  grab: 'Grab', take: 'Pick up', chop: 'Chop', put: 'Put down', serve: 'Serve', bin: 'Bin it', throw: 'Throw',
};
const HURRY_SECONDS = 20;

function clock(seconds: number): string {
  const whole = Math.ceil(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** A row of symbols, the lost ones faded. Read out as "3 of 5 stars". */
function Row({ name, symbol, count, of }: { name: string; symbol: string; count: number; of: number }) {
  const total = Math.max(count, of);
  return (
    <span className="row" role="img" aria-label={`${count} of ${total} ${name}`}>
      {Array.from({ length: total }, (_, i) => <i key={i} className={i < count ? '' : 'lost'}>{symbol}</i>)}
    </span>
  );
}

function Hands({ state }: { state: GameState }) {
  const held = state.foods.find((f) => f.place.in === 'hand');
  const intent = intentOf(state);
  return (
    <footer className="hands">
      {held && <span className={`held ${qualityOf(held)}`}>{qualityOf(held)} {INGREDIENTS[held.ingredient].label.toLowerCase()}</span>}
      {intent && <span className="hint"><kbd>Space</kbd> {INTENT_LABEL[intent.do]}</span>}
    </footer>
  );
}

function Streak({ streak }: { streak: number }) {
  if (streak < 2) return null;
  return <b key={streak} className="streak">×{multiplierOf(streak)} <small>{streak} in a row</small></b>;
}

function Message({ state, text }: { state: GameState; text: string | undefined }) {
  const { waiting, next } = state.horde;
  if (waiting > 0 && next > 1) return <p className="notice horde" role="status">Zombies at the door in {Math.ceil(next)}</p>;
  return <p className="notice" role="status">{text}</p>;
}

export function Hud({ session, actions }: { session: Session; actions: UiActions }) {
  const { next: state, notice, save: { settings } } = session;
  const seconds = secondsLeft(state);
  return (
    <>
      <header className="hud">
        <b className="coins">{state.score.coins} <small>coins</small></b>
        <b className={seconds < HURRY_SECONDS ? 'time hurry' : 'time'}>{clock(seconds)}</b>
        <Row name="lives" symbol="♥" count={state.score.lives} of={settings.lives} />
        <Row name="stars" symbol="★" count={state.score.reputation} of={RULES.reputation} />
        <Streak streak={state.score.streak} />
        <button type="button" onClick={actions.togglePause}>Pause</button>
      </header>
      <Message state={state} text={notice?.text} />
      <Hands state={state} />
    </>
  );
}
