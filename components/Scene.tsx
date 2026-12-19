import { wide } from '../lib/art';

// A painted scene in layers. It always covers its box and keeps the point fx of the picture in view.
// words sit between the sky and whatever stands in front of it; children are placed in the picture's own percentages.
// soft keeps the original painting instead of the sharpened one: the owner prefers it in Fans and the last screen.
export type SceneName = 'bowl' | 'arena' | 'city' | 'night';
export default function Scene({ name, alt, fx, words, children, now = false, soft = false }: { name: SceneName; alt: string; fx: number; words?: React.ReactNode; children?: React.ReactNode; now?: boolean; soft?: boolean }) {
  const pic = (layer: string, a = '') => <img className={layer} {...(soft ? { src: `/art/${name}-${layer}.webp` } : wide(`${name}-${layer}`))} width={1344} height={756} alt={a} loading={now ? 'eager' : 'lazy'} decoding="async" />;
  return (
    <div className={`scene ${name}`} style={{ ['--fx' as string]: fx }}>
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

// The folder's corners, in the colour behind the painting. See unfold in lib/motion.ts.
export const Cuts = () => <div className="cuts" aria-hidden="true"><i /><i /><i /></div>;
