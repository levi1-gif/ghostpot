import Loader from '../components/Loader';
import Smooth from '../components/Smooth';
import Hero from '../components/Hero';
import Film from '../components/Film';
import Upcoming from '../components/Upcoming';
import Games from '../components/Games';
import Match from '../components/Match';
import Fans from '../components/Fans';
import Fighters from '../components/Fighters';
import Board from '../components/Board';
import Foot from '../components/Foot';
import { TRAILER } from '../lib/data';
import { HOME } from '../lib/home';

// the title and the line under it come from app/layout.tsx; this says which address is the real one
export const metadata = { alternates: { canonical: '/' } };

// Who we are, in the form search engines read (schema.org): the name to show next to our pages, and the logo. Everything in it is written here, nothing
// comes from a player. Google's own rules leave out events that only happen online, so the events are plain words on their pages instead
const ABOUT = { '@context': 'https://schema.org', '@graph': [
  { '@type': 'Organization', '@id': `${HOME}/#us`, name: 'GhostCup', url: `${HOME}/`, logo: `${HOME}/icon.png`, description: 'GhostCup runs free esports cups and team matches. Players compete behind a ghost mask, stream their matches and watch other people play.' },
  { '@type': 'WebSite', '@id': `${HOME}/#site`, name: 'GhostCup', alternateName: 'Ghost Cup', url: `${HOME}/`, inLanguage: 'en', publisher: { '@id': `${HOME}/#us` } }
] };

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ABOUT).replace(/</g, '\\u003c') }} />
      <Loader />
      <Smooth />
      <div id="smooth-wrapper"><div id="smooth-content"><main id="top"><Hero />{TRAILER && <Film />}<Upcoming /><Games /><Match /><Fans /><Fighters /><Board /></main><Foot /></div></div>
    </>
  );
}
