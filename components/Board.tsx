'use client';
import { useRef } from 'react';
import { gsap, ScrollTrigger, useGSAP, arrive, hold, own, MOVE, SMALL } from '../lib/motion';
import { SCENE_OF } from '../lib/data';
import { EYES, fromCode, ownLook } from '../lib/look';
import { useRanks } from '../lib/me';
import Portrait from './Portrait';
import Scene, { Cuts, Lines } from './Scene';

// The five best, climbing to the great cup. On a wide screen each one stands on their own step. On an upright one the steps lie on
// their side: five bars, the longest at the top, so every name can be read. A place nobody has earned yet is a shadow.
export default function Board() {
  const el = useRef<HTMLElement>(null), { name, fx, alt } = SCENE_OF['/leaderboard'];
  const live = useRanks(-1)?.top ?? [], best = [0, 1, 2, 3, 4].map(p => live[p] ?? null);
  useGSAP(() => {
    gsap.matchMedia().add({ move: MOVE, small: SMALL }, c => {
      if (!c.conditions!.move) return;
      const small = !!c.conditions!.small, stage = el.current!.querySelector<HTMLElement>('.stage')!;
      arrive(stage.querySelector<HTMLElement>('.ascent')!, stage);
      // stays put long enough to read the five names
      if (!own()) ScrollTrigger.create(hold(stage, 0.6));
      const t = gsap.timeline({ scrollTrigger: { trigger: stage, start: 'top 55%' } });
      t.from('.ascent .words i', { yPercent: 120, duration: 0.8, stagger: 0.08, ease: 'expo.out' }, 0).from('.told > *', { y: 40, autoAlpha: 0, duration: 0.7, stagger: 0.07, ease: 'power3.out' }, 0.15);
      [4, 3, 2, 1, 0].forEach((p, i) => t.from(`.k${p} .riser`, { [small ? 'xPercent' : 'yPercent']: small ? -104 : 105, duration: 0.55, ease: 'power3.out' }, 0.1 + i * 0.11).from(`.k${p} .bust`, { yPercent: 110, duration: 0.6, ease: 'back.out(1.5)' }, 0.3 + i * 0.11));
    });
  }, { scope: el });
  return (
    <section ref={el} id="board" className="board">
      <Lines v={[28, 40, 52]} h={[18]} />
      <div className="track"><div className="stage"><div data-deep className="ascent">
        <Scene name={name} phone={name} fx={fx} alt={alt} words={<h2><span><i>Top</i></span> <span><i>ghosts</i></span></h2>} />
        <div className="told" data-fade><p>{live.length ? 'Win and you climb. Everyone can see your record, but only behind your mask.' : 'Win a cup match and you climb. The places below are still open.'}</p><a className="cut" href="/leaderboard">See every game</a></div>
        <ol className="stairs">
          {best.map((r, p) => {
            const look = r ? fromCode(r.look)! : ownLook([5, 0, 2, 3, 1][p]);
            return <li key={p} className={`k${p} ${r ? '' : 'vacant'}`} style={{ ['--eye' as string]: EYES[look.eye].c }}><div className="peep"><div className="bust"><Portrait look={look} mood={p ? 'angry' : 'happy'} /></div></div><div className="riser"><span className="no">{p + 1}</span><b>{r ? r.name : 'Open'}</b><span className="rec">{r ? `${r.won} won, ${r.lost} lost` : p ? 'Nobody yet' : 'It could be you'}</span></div></li>;
          })}
        </ol>
        <Cuts />
      </div></div></div>
    </section>
  );
}
