import { FIGHTERS } from '../lib/data';
import { card, tall } from '../lib/art';
import { EYES, MOODS, SKINS, bodyArt, type Look } from '../lib/look';
import { Mask, type Mood } from './Eyes';

// A ghost built from its parts. Every fighter is painted in the same pose, so any mask fits any of them.
// big is for one that fills the screen.
export default function Portrait({ look, mood, big = false }: { look: Look; mood?: Mood; big?: boolean }) {
  const skin = SKINS[look.skin].art;
  return (
    <div className="duelist">
      <img {...(big ? tall : card)(bodyArt(look.body).slice(5, -5))} width={1024} height={1024} alt="" />
      {skin && <img className="tone" key={skin} src={`/art/${FIGHTERS[look.body].art}-${skin}.webp`} width={1024} height={1024} alt="" />}
      <Mask className="fits" finish={FIGHTERS[look.mask].mask} eye={EYES[look.eye].c} mood={mood ?? MOODS[look.mood]} big={big} />
    </div>
  );
}
