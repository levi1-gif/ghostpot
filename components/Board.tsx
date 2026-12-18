'use client';
import { useRef } from 'react';
import { gsap, useGSAP, arrive, MOVE, SMALL } from '../lib/motion';
import { SCENE_OF, ranked } from '../lib/data';
import { EYES, fromCode } from '../lib/look';
import { useRanks } from '../lib/me';
import Portrait from './Portrait';
import Scene, { Cuts, Lines } from './Scene';

// The five best, climbing to the pot. On a wide screen each one stands on their own step. On an upright one the steps lie on
// their side: five bars, the longest at the top, so every name can be read.
export default function Board() {
  const el = useRef<HTMLElement>(null), { name, fx, alt } = SCENE_OF['/leaderboard'];
  const live = useRanks(-1)?.top, best = (live?.length ? live : ranked(-1).map(r => ({ ...r, practice: true }))).slice(0, 5);
  useGSAP(() => {
    gsap.matchMedia().add({ move: MOVE, small: SMALL }, c => {
      if (!c.conditions!.move) return;
      const small = !!c.conditions!.small, hold = el.current!.querySelector<HTMLElement>('.stage')!;
      arrive(hold.querySelector<HTMLElement>('.ascent')!, hold);
      // stays put long enough to read the five names
      gsap.timeline({ scrollTrigger: { trigger: hold, start: 'top top', end: '+=60%', pin: true } });
      const t = gsap.timeline({ scrollTrigger: { trigger: hold, start: 'top 35%' } });
      t.from('.ascent .words i', { yPercent: 120, duration: 0.8, stagger: 0.08, ease: 'expo.out' }, 0).from('.told > *', { y: 40, autoAlpha: 0, duration: 0.7, stagger: 0.07, ease: 'power3.out' }, 0.15);
      [4, 3, 2, 1, 0].forEach((p, i) => t.from(`.k${p} .riser`, { [small ? 'xPercent' : 'yPercent']: small ? -104 : 105, duration: 0.55, ease: 'power3.out' }, 0.1 + i * 0.11).from(`.k${p} .bust`, { yPercent: 110, duration: 0.6, ease: 'back.out(1.5)' }, 0.3 + i * 0.11));
    });
  }, { scope: el });
  return (
    <section ref={el} id="board" className="board">
      <Lines v={[25, 50, 75]} h={[18, 34]} />
      <div className="stage"><div data-deep className="ascent">
        <Scene name={name} fx={fx} alt={alt} words={<h2><span><i>Top</i></span> <span><i>ghosts</i></span></h2>} />
        <div className="told" data-ride="0.3"><p>Win and you climb. Everyone can see your record, but only behind your mask.</p><a className="cut" href="/leaderboard">See every game</a><p className="hint">{best.every(r => r.practice) ? 'All practice ghosts. Nobody real has beaten them yet.' : `${best.filter(r => r.practice).length} of these are practice ghosts.`}</p></div>
        <ol className="stairs">
          {best.map((r, p) => {
            const look = fromCode(r.look)!;
            return <li key={p} className={`k${p}`} style={{ ['--eye' as string]: EYES[look.eye].c }}><div className="peep"><div className="bust"><Portrait look={look} mood={p ? 'angry' : 'happy'} /></div></div><div className="riser"><span className="no">{p + 1}</span><b>{r.name}</b><span className="rec">{r.won} won, {r.lost} lost</span></div></li>;
          })}
        </ol>
        <Cuts />
      </div></div>
    </section>
  );
}
