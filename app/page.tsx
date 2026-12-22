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

// the title and the line under it come from app/layout.tsx; this says which address is the real one
export const metadata = { alternates: { canonical: '/' } };

export default function Page() {
  return (
    <>
      <Loader />
      <Smooth />
      <div id="smooth-wrapper"><div id="smooth-content"><main id="top"><Hero />{TRAILER && <Film />}<Upcoming /><Games /><Match /><Fans /><Fighters /><Board /></main><Foot /></div></div>
    </>
  );
}
