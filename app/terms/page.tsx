import Scene from '../../components/Scene';
import Terms from '../../components/Terms';
import { SCENE_OF } from '../../lib/data';
import { canAir } from '../../server/air.ts';

export const metadata = { title: 'Terms and conditions | GhostCup', description: 'The terms for playing, streaming and watching on GhostCup.', alternates: { canonical: '/terms' } };
export default function Page() {
  const { name, fx, alt } = SCENE_OF['/terms'];
  return (
    <main className="app terms">
      <div className="back"><Scene name={name} fx={fx} alt={alt} now words={<h1 aria-label="Terms and conditions"><span><i>The</i></span> <span><i>terms</i></span></h1>} /></div>
      <div className="sheet"><Terms air={canAir()} /></div>
    </main>
  );
}
