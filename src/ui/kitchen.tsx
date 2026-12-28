import type { ReactNode } from 'react';
import { ITEMS } from '../data/items.ts';
import { sameTile, type Placed, type Problem } from '../game/index.ts';
import type { Session } from '../session/index.ts';
import type { UiActions } from './model.ts';

const PROBLEMS: Readonly<Record<Problem, string>> = {
  outside: 'That is outside the kitchen.',
  counter: 'Keep the way along the counter free, or nobody gets served.',
  blocked: 'That would block the way. The chef must reach everything.',
};

const nameOf = ({ item }: Placed): string => ITEMS[item].label.toLowerCase();

function Hint({ session: { hand: { held, problem } }, ahead }: { session: Session; ahead: Placed | undefined }) {
  if (problem) return <p role="status" className="bad">{PROBLEMS[problem]}</p>;
  const thing = held ?? ahead;
  if (!thing) return <p role="status" className="keys keyboard">Walk up to something and lift it, or click it and the chef fetches it.</p>;
  const { label, text } = ITEMS[thing.item];
  return <p role="status"><b>{label}.</b> {text}</p>;
}

/** What the button does right now, in words. */
function labelOf(held: Placed | null, ahead: Placed | undefined): string {
  if (!held) return ahead ? `Lift the ${nameOf(ahead)}` : 'Lift';
  return ahead ? `Swap with the ${nameOf(ahead)}` : 'Put it down';
}

function Key({ keys, children }: { keys: readonly string[]; children: ReactNode }) {
  return <li>{keys.map((key) => <kbd key={key}>{key}</kbd>)} {children}</li>;
}

function Legend({ held, ahead }: { held: Placed | null; ahead: Placed | undefined }) {
  return (
    <>
      <ul className="legend keys keyboard" aria-label="Keys">
        <Key keys={['W', 'A', 'S', 'D']}>or arrows: walk</Key>
        <Key keys={['Space']}><b>{labelOf(held, ahead)}</b></Key>
        <Key keys={['Esc']}>{held ? 'Take it back' : 'Done'}</Key>
        <Key keys={['Click']}>{held ? 'Put it there' : 'Fetch that'}</Key>
      </ul>
      <p className="keys touch">{held ? 'Tap where it should go.' : 'Tap a thing and the chef lifts it. Then tap a place.'}</p>
    </>
  );
}

/** The bar above the kitchen while the player moves things. */
export function KitchenBar({ session, actions }: { session: Session; actions: UiActions }) {
  const { hand, next, night } = session;
  const ahead = next.layout.find((placed) => sameTile(placed, hand.at));
  return (
    <main className="bar">
      <Hint session={session} ahead={ahead} />
      <Legend held={hand.held} ahead={ahead} />
      <div className="go">
        <button type="button" className="primary" onClick={() => actions.play(night)}>Open night {night + 1}</button>
        <button type="button" onClick={(e) => { e.currentTarget.blur(); actions.resetKitchen(); }}>Put everything back</button>
        <button type="button" onClick={actions.backToMenu}>Done</button>
      </div>
    </main>
  );
}
