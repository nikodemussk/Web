import { ITEMS } from '../data/items.ts';
import type { Problem } from '../game/index.ts';
import type { Session } from '../session/index.ts';
import type { UiActions } from './model.ts';

const PROBLEMS: Readonly<Record<Problem, string>> = {
  outside: 'That is outside the kitchen.',
  counter: 'Keep the way along the counter free, or nobody gets served.',
  blocked: 'That would block the way. The chef must reach everything.',
};

function Hint({ session: { hand, next } }: { session: Session }) {
  if (hand.problem) return <p role="status" className="bad">{PROBLEMS[hand.problem]}</p>;
  const held = next.layout.find(({ id }) => id === hand.held);
  if (!held) return <p role="status">Drag anything to a new place. Drop it on something else and the two swap.</p>;
  const { label, text } = ITEMS[held.item];
  return <p role="status"><b>{label}.</b> {text}</p>;
}

/** The bar below the kitchen while the player moves things. */
export function KitchenBar({ session, actions }: { session: Session; actions: UiActions }) {
  return (
    <main className="bar">
      <Hint session={session} />
      <div className="go">
        <button type="button" className="primary" onClick={() => actions.play(session.night)}>Open night {session.night + 1}</button>
        <button type="button" onClick={actions.resetKitchen}>Put everything back</button>
        <button type="button" onClick={actions.backToMenu}>Done</button>
      </div>
    </main>
  );
}
