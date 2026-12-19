'use client';
import { useRef } from 'react';
import { gsap, useGSAP } from '../lib/motion';
import { face } from '../lib/art';
import type { Finish } from '../lib/data';

export type Mood = 'calm' | 'angry' | 'happy' | 'lost';

// Every mood is the same kind of curve, so one can melt into another.
const FLAT: Record<Mood, [string, string]> = {
  calm: ['M0 -25Q-4 0 0 25', 'M0 -25Q-4 0 0 25'],
  angry: ['M-14 -13Q0 -5 14 10', 'M-14 -13Q0 -5 14 10'],
  happy: ['M-14 9Q0 -20 14 9', 'M-14 9Q0 -20 14 9'],
  lost: ['M-11 -15Q0 0 11 15', 'M11 -15Q0 0 -11 15']
};

function Line({ d, d2 }: { d: string; d2?: string }) {
  return <>{[d, d2 ?? d].map((p, i) => <g key={i}><path className="glow" data-s={i} d={p} /><path className="core" data-s={i} d={p} /></g>)}</>;
}

// A pair of ghost eyes seen from the front.
export function Eyes({ mood = 'calm', className = '' }: { mood?: Mood; className?: string }) {
  const el = useRef<SVGSVGElement>(null), first = useRef(mood);
  useGSAP(() => {
    for (const s of [0, 1]) gsap.to(el.current!.querySelectorAll(`[data-s="${s}"]`), { attr: { d: FLAT[mood][s] }, duration: 0.45, ease: 'back.out(1.6)' });
  }, { dependencies: [mood] });
  const [a, b] = FLAT[first.current];
  return (
    <svg ref={el} className={`eyes ${className}`} viewBox="-58 -42 116 84" aria-hidden="true">
      {[-1, 1].map(s => (
        <g key={s} transform={`translate(${s * 30} 0) scale(${-s} 1)`}>
          <g className="lid"><ellipse className="glass" rx="22" ry="38" /><g className={s < 0 ? 'look' : 'look flip'}><Line d={a} d2={b} /></g></g>
        </g>
      ))}
    </svg>
  );
}

// The letters of the name that are eyes: the O is one, and the U is a cup with one sitting in it.
export const EyeO = () => <svg className="eyeo" viewBox="-24 -40 48 80" aria-hidden="true"><g className="lid"><ellipse className="glass" rx="22" ry="38" /><g className="look"><Line d={FLAT.calm[0]} /></g></g></svg>;
const EyeU = () => <svg className="eyeo" viewBox="-30 -40 60 80" aria-hidden="true"><path className="cup-u" d="M-25 -38.5V13A25 20.5 0 0 0 25 13V-38.5" /><g transform="translate(0 -7) scale(.735)"><g className="lid"><ellipse className="glass" rx="22" ry="38" /><g className="look"><Line d={FLAT.calm[0]} /></g></g></g></svg>;
export const Wordmark = () => <span className="wordmark"><span className="sr">GhostCup</span><span aria-hidden="true">GH<EyeO />STC<EyeU />P</span></span>;

// The same moods, drawn in the painted mask's own measurements. Near eye first, then the far one.
export const PAINTED: Record<Mood, [string, string][]> = {
  calm: [['M448 274Q437 330 451 404', 'M448 274Q437 330 451 404'], ['M306 295Q298 340 313 405', 'M306 295Q298 340 313 405']],
  angry: [['M477 312Q450 328 422 356', 'M477 312Q450 328 422 356'], ['M293 318Q306 332 322 356', 'M293 318Q306 332 322 356']],
  happy: [['M420 356Q450 292 480 356', 'M420 356Q450 292 480 356'], ['M293 358Q306 300 323 358', 'M293 358Q306 300 323 358']],
  lost: [['M424 308Q450 338 476 368', 'M476 308Q450 338 424 368'], ['M294 316Q307 344 322 374', 'M322 316Q307 344 294 374']]
};
export function PaintedEyes({ mood = 'calm' }: { mood?: Mood }) {
  const el = useRef<SVGGElement>(null), first = useRef(mood);
  useGSAP(() => {
    el.current!.querySelectorAll('.look').forEach((g, i) => { for (const s of [0, 1]) gsap.to(g.querySelectorAll(`[data-s="${s}"]`), { attr: { d: PAINTED[mood][i][s] }, duration: 0.4, ease: 'back.out(1.6)' }); });
  }, { dependencies: [mood] });
  return <g ref={el} className="painted">{PAINTED[first.current].map(([a, b], i) => <g className="look" key={i}><Line d={a} d2={b} /></g>)}</g>;
}

// A loose mask that floats on its own.
export function Mask({ finish, eye, mood, big = false, className = '', style }: { finish: Finish; eye: string; mood?: Mood; big?: boolean; className?: string; style?: React.CSSProperties }) {
  return (
    <div className={`mask ${className}`} style={{ ...style, ['--eye' as string]: eye }}>
      <img {...face(`mask-${finish}`, big ? '(max-width: 599px) 20vw, 34vw' : undefined)} width={344} height={462} alt="" decoding="async" />
      <svg viewBox="268 150 344 462" aria-hidden="true"><PaintedEyes mood={mood} /></svg>
    </div>
  );
}
