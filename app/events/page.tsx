import Events from '../../components/Events';
import { inWords } from '../../lib/data';
import { listed } from '../../server/listed';

// The page is made again every few minutes, for the plain list in it
export const revalidate = 300;

export const metadata = { title: 'Events and prizes | GhostCup', description: 'Every event and evening cup coming up on GhostCup, when it starts and what the winner gets. Look around without signing in.', alternates: { canonical: '/events' } };

// Everybody with a normal browser gets the live list. Search engines and AI tools that run no scripts read this one: the same events, as plain words.
export default async function Page() {
  const events = await listed();
  return <Events plain={<noscript><section className="sheet plain-words">
    <h2>Events on GhostCup</h2>
    {events.length ? <ul>{events.map(e => <li key={e.id}><h3><a href={`/cup/${e.id}`}>{e.event}</a></h3><p>{inWords(e)}</p>{e.about && <p>{e.about}</p>}</li>)}</ul> : <p>No special event is set right now. Evening cups are open every day, 1v1, and free to enter.</p>}
  </section></noscript>} />;
}
