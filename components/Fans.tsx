'use client';
import { useRef, useState } from 'react';
import { gsap, useGSAP, unfold, PIN } from '../lib/motion';
import { LEAST, MOST, coins, winBack, type Finish } from '../lib/data';
import { Mask } from './Eyes';
import Scene, { Cuts, Lines } from './Scene';

const SIDES = [{ name: 'The King', eye: '#ffb02e', pool: 6000 }, { name: 'The Brawler', eye: '#35e4ff', pool: 4000 }];
const ROWS = [{ n: 11, size: 7.4, y: 0, o: 0.45 }, { n: 8, size: 11, y: 9, o: 0.75 }, { n: 5, size: 18, y: 22, o: 1 }];
const FIN: Finish[] = ['bone', 'hacker', 'striker', 'boss', 'wanderer', 'brawler', 'king'];
const BET = 50;
// A sample sum: what the other side put in, minus 10%, shared by the size of each winning side.
const back = (side: number) => winBack(BET, SIDES[side].pool + BET, SIDES[1 - side].pool);

export default function Fans() {
  const el = useRef<HTMLElement>(null), [side, setSide] = useState(0);
  const total = SIDES[0].pool + SIDES[1].pool + BET, left = (SIDES[0].pool + (side === 0 ? BET : 0)) / total;

  useGSAP(() => {
    const mm = gsap.matchMedia(), q = gsap.utils.selector(el);
    mm.add(PIN, () => {
      const stage = q('.stage')[0];
      gsap.timeline({ scrollTrigger: { trigger: stage, start: 'top top', end: '+=135%', pin: true, scrub: 0.5, invalidateOnRefresh: true } })
        .add(unfold(q('.window')[0], { small: 0.5, lean: 5, ease: 'power2.inOut' }), 0)
        .from(q('.stands'), { scale: 1.3, duration: 1.2, ease: 'power2.out' }, 0).from(q('.crowd'), { scale: 1.7, yPercent: 30, duration: 1, ease: 'power2.out' }, 0)
        .from(q('.say > *'), { y: 50, autoAlpha: 0, stagger: 0.08, duration: 0.4 }, 0.65).to({}, { duration: 0.5 });
      gsap.to(q('.tier'), { y: i => -6 - i * 5, rotation: i => (i % 2 ? 0.6 : -0.6), duration: i => 1.5 - i * 0.2, repeat: -1, yoyo: true, ease: 'sine.inOut', stagger: 0.3, scrollTrigger: { trigger: stage, start: 'top bottom', end: '+=250%', toggleActions: 'play pause resume pause' } });
    });
  }, { scope: el });

  let seat = 0;
  return (
    <section ref={el} id="fans" className="fans">
      <Lines v={[25, 75]} h={[12]} />
      <div className="stage"><div className="window" data-deep>
        <div className="stands"><Scene name="arena" fx={0.5} alt="" soft /></div>
        <div className="crowd" aria-hidden="true">
          {ROWS.map((r, j) => <div key={j} className="tier" style={{ zIndex: j, opacity: r.o }}>{Array.from({ length: r.n }, (_, i) => {
            const at = (i + 0.5) / r.n, on = at < left ? 0 : 1; seat++;
            return <Mask key={i} finish={FIN[(seat * 5) % 7]} eye={SIDES[on].eye} style={{ width: `${r.size}%`, left: `${(at * 100 - r.size / 2 + (j % 2 ? 2 : -1)).toFixed(2)}%`, top: `${r.y + (i % 2) * 2}%` }} />;
          })}</div>)}
        </div>
        <div className="say" data-ride="0.38">
          <i className="ln h" /><h2>Fans can back a side</h2>
          <p>Players stream their matches on the <a href="/watch">Watch page</a>, and anybody can watch for free. For three minutes after the draw, you can put {LEAST} to {MOST} free coins behind one player. If they win, you share what the other side put in, minus 10%.</p>
          <div>
            <div className="sides" role="group" aria-label="Pick a side in this sample match">
              {SIDES.map((s, i) => <button key={s.name} aria-pressed={side === i} onClick={() => setSide(i)} style={{ ['--eye' as string]: s.eye }}>Back {s.name}</button>)}
            </div>
            <div className="pool" aria-hidden="true"><i style={{ width: `${left * 100}%` }} /></div>
            <p className="back" aria-live="polite">This match is only an example. Put {coins(BET)} behind {SIDES[side].name}, and a win gives you back <b>{coins(back(side))}</b>.</p>
          </div>
        </div>
        <i className="dusk" />
        <Cuts />
      </div></div>
    </section>
  );
}
