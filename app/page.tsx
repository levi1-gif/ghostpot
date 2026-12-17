import Loader from '../components/Loader';
import Smooth from '../components/Smooth';
import Hero from '../components/Hero';
import Games from '../components/Games';
import Match from '../components/Match';
import Fans from '../components/Fans';
import Fighters from '../components/Fighters';
import Board from '../components/Board';
import Foot from '../components/Foot';

export default function Page() {
  return (
    <>
      <Loader />
      <Smooth />
      <div id="smooth-wrapper"><div id="smooth-content"><main id="top"><Hero /><Games /><Match /><Fans /><Fighters /><Board /></main><Foot /></div></div>
    </>
  );
}
