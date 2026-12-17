import { FIGHTERS } from '../lib/data';
import { BACKS, EYES, type Look } from '../lib/look';
import { Eyes, PaintedEyes, type Mood } from './Eyes';
import Portrait from './Portrait';

// the card's outline, for the neon that lights up around whoever matters right now
export const EDGE = '0,0 56,0 64,8 100,8 100,110 85,125 4,125 4,90 0,86.25';

// One player's card: a painted fighter, or a ghost somebody made (look). With neither it is an empty seat, with only a pair of eyes in the dark.
export default function Ghost({ fighter = null, look, name, sub, lit = false, mood = look ? undefined : 'calm', className = '' }: { fighter?: number | null; look?: Look | null; name: string; sub?: string; lit?: boolean; mood?: Mood; className?: string }) {
  const f = fighter === null ? null : FIGHTERS[fighter];
  return (
    <figure className={`card ghost ${lit ? 'lit' : ''} ${className}`} style={{ ['--eye' as string]: look ? EYES[look.eye].c : f?.eye ?? '#fff' }}>
      <div className="face" style={{ background: look ? BACKS[look.back].css : f?.ground ?? '#1b1522' }}>
        {look ? <Portrait look={look} mood={mood} /> : f ? <div className="duelist"><img src={`/art/${f.art}.webp`} width={1024} height={1024} alt="" />{f.art === 'duelist' && <svg viewBox="0 0 1024 1024" aria-hidden="true"><PaintedEyes mood={mood} /></svg>}</div> : <Eyes mood={mood ?? 'calm'} />}
      </div>
      <svg className="neon" viewBox="0 0 100 125" aria-hidden="true"><polygon points={EDGE} /><polygon points={EDGE} /></svg>
      <figcaption><b>{name}</b>{sub && <span>{sub}</span>}</figcaption>
    </figure>
  );
}
