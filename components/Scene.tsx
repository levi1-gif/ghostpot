import { wide } from '../lib/art';

// A painted scene in layers. It always covers its box and keeps the point fx of the picture in view.
// words sit between the sky and whatever stands in front of it; children are placed in the picture's own percentages.
// soft keeps the original painting instead of the sharpened one: the owner prefers it in Fans and the last screen.
// phone is the name of one upright picture that takes the place of all three layers on a phone (art-src/phone.py).
const HAND = '(max-width: 479px) and (orientation: portrait)', NONE = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
export const Upright = ({ name, children }: { name?: string; children: React.ReactNode }) => <picture className="upright"><source media={HAND} srcSet={name ? `/art/${name}-phone.webp` : NONE} />{children}</picture>;
export type SceneName = 'bowl' | 'arena' | 'city' | 'night';
export default function Scene({ name, alt, fx, words, children, now = false, soft = false, phone }: { phone?: string; name: SceneName; alt: string; fx: number; words?: React.ReactNode; children?: React.ReactNode; now?: boolean; soft?: boolean }) {
  const pic = (layer: string, a = '') => { const i = <img className={layer} {...(soft ? { src: `/art/${name}-${layer}.webp` } : wide(`${name}-${layer}`))} width={1344} height={756} alt={a} loading={now ? 'eager' : 'lazy'} decoding="async" />; return phone ? <Upright name={layer === 'bg' ? phone : undefined}>{i}</Upright> : i; };
  return (
    <div className={`scene ${name}${phone ? ' single' : ''}`} style={{ ['--fx' as string]: fx }}>
      <div className="cam">{pic('bg', alt)}{words && <div className="words">{words}</div>}{pic('mid')}{children}</div>
      {pic('fg')}
    </div>
  );
}

// Hairlines that split a space into cells, in the text colour of wherever they stand. v and h are percentages across and down,
// and a small cross marks every place where two of them meet. On the landing page they draw themselves (components/Smooth.tsx).
export const Lines = ({ v = [], h = [], className = '' }: { v?: number[]; h?: number[]; className?: string }) => (
  <div className={`lines ${className}`} aria-hidden="true">
    {v.map(x => <i key={x} className="ln v" style={{ left: `${x}%` }} />)}{h.map(y => <i key={y} className="ln h" style={{ top: `${y}%` }} />)}
    {v.flatMap(x => h.map(y => <i key={`${x} ${y}`} className="cross" style={{ left: `${x}%`, top: `${y}%` }} />))}
  </div>
);

// What turns a painting into a card: a dark shade it comes out of and a pale one it leaves into, a step down at the top, a step up at the bottom, a notch in the side and a round
// corner, all in the colour behind it. See unfold in lib/motion.ts.
const STEP = <svg viewBox="0 0 190 100" aria-hidden="true"><path d="M0 0C42 0 60 8 76 26L114 72C130 92 148 100 190 100V0Z" /></svg>;
export const Cuts = () => <div className="cuts" aria-hidden="true"><b /><i>{STEP}</i><i>{STEP}</i><i><svg viewBox="0 0 50 100"><path d="M0 0H50C50 24 46 36 34 48L13 68C3 78 0 86 0 100Z" /></svg></i><i /><b /></div>;
