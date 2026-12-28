import { INGREDIENTS } from '../data/ingredients.ts';
import { RULES } from '../data/rules.ts';
import { SKILL_IDS, SKILLS, type SkillId } from '../data/skills.ts';
import { goalsOf, intentOf, multiplierOf, qualityOf, secondsLeft, waitFor, type GameState, type Intent } from '../game/index.ts';
import type { Session } from '../session/index.ts';
import type { UiActions } from './model.ts';
import { Stars } from './nights.tsx';

const INTENT_LABEL: Readonly<Record<Intent['do'], string>> = {
  grab: 'Grab', take: 'Pick up', chop: 'Chop', put: 'Put down', serve: 'Serve', bin: 'Bin it', throw: 'Throw',
};
const HURRY_SECONDS = 20;

function clock(seconds: number): string {
  const whole = Math.ceil(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** A row of symbols, the lost ones faded. Read out as "3 of 5 lives". */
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

const KEY_LABEL: Readonly<Partial<Record<SkillId, string>>> = { dash: 'Shift', squeak: 'Q' };

function Skills({ state, use }: { state: GameState; use: UiActions['useSkill'] }) {
  return (
    <div className="skills">
      {SKILL_IDS.map((id) => {
        const wait = waitFor(state, id);
        if (wait === null) return null;
        return (
          <button key={id} type="button" className={wait > 0 ? 'resting' : ''} onPointerDown={() => use(id)}>
            <kbd>{KEY_LABEL[id]}</kbd> {SKILLS[id].label}{wait >= 1 && <small> {Math.ceil(wait)}</small>}
          </button>
        );
      })}
    </div>
  );
}

/** The coins, and how many are missing for the next star. */
function Coins({ session: { night, next: { score }, save } }: { session: Session }) {
  const goals = goalsOf(night, save.settings);
  const goal = goals.find((coins) => score.coins < coins);
  return (
    <>
      <b className="coins">{score.coins} <small>{goal ? `of ${goal} coins` : 'coins'}</small></b>
      <Stars count={goals.filter((coins) => score.coins >= coins).length} />
    </>
  );
}

export function Hud({ session, actions }: { session: Session; actions: UiActions }) {
  const { next: state, notice } = session;
  const seconds = secondsLeft(state);
  return (
    <>
      <header className="hud">
        <Coins session={session} />
        <b className={seconds < HURRY_SECONDS ? 'time hurry' : 'time'}>{clock(seconds)}</b>
        <Row name="lives" symbol="♥" count={state.score.lives} of={state.settings.lives} />
        <span className="reputation"><small>Reputation</small> <Row name="reputation" symbol="●" count={state.score.reputation} of={RULES.reputation} /></span>
        <Streak streak={state.score.streak} />
        <button type="button" onClick={actions.togglePause}>Pause</button>
      </header>
      <Message state={state} text={notice?.text} />
      <Hands state={state} />
      <Skills state={state} use={actions.useSkill} />
    </>
  );
}
