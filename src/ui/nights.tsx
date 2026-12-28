import { NIGHTS } from '../data/nights.ts';
import { goalsOf } from '../game/index.ts';
import { isOpenNight, newsAfter, wonNights, type Session } from '../session/index.ts';
import type { UiActions } from './model.ts';

const MOST_STARS = 3;

export function Stars({ count }: { count: number }) {
  return (
    <span className="row" role="img" aria-label={`${count} of ${MOST_STARS} stars`}>
      {Array.from({ length: MOST_STARS }, (_, i) => <i key={i} className={i < count ? '' : 'lost'}>★</i>)}
    </span>
  );
}

export function Goals({ session: { night, save } }: { session: Session }) {
  const [one, two, three] = goalsOf(night, save.settings);
  return <small>★ {one} · ★★ {two} · ★★★ {three} coins</small>;
}

/** All nights of the campaign, and what waits in the chosen one. */
export function Nights({ session, choose }: { session: Session; choose: UiActions['choose'] }) {
  const { night, save: { records } } = session;
  const chosen = NIGHTS[night];
  return (
    <section aria-label="Nights" className="nights">
      <div className="calendar">
        {NIGHTS.map(({ name }, i) => (
          <button key={name} type="button" aria-pressed={i === night} disabled={!isOpenNight(records, i)} onClick={() => choose(i)}
            aria-label={`Night ${i + 1}, ${name}, ${records[i]?.stars ?? 0} stars`}>
            <b>{i + 1}</b><Stars count={records[i]?.stars ?? 0} />
          </button>
        ))}
      </div>
      {chosen && <p><b>Night {night + 1}. {chosen.name}.</b> {chosen.text}<br /><Goals session={session} /></p>}
      <NextUnlock won={wonNights(records)} />
    </section>
  );
}

function NextUnlock({ won }: { won: number }) {
  const next = newsAfter(won + 1);
  if (!next.length) return null;
  return <p className="quiet">Win night {won + 1} to get: {next.map(({ label }) => label).join(', ')}.</p>;
}

/** What the last night unlocked. */
export function News({ session: { outcome, save } }: { session: Session }) {
  const won = wonNights(save.records);
  if (!outcome || won === outcome.wonBefore) return null;
  return (
    <section aria-label="New" className="news">
      <h2>New for you</h2>
      <ul>{newsAfter(won).map(({ label, text, kind }) => <li key={label} className={kind}><b>{label}</b> {text}</li>)}</ul>
    </section>
  );
}
