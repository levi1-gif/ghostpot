'use client';
import { useRef, useState } from 'react';
import { gsap, useGSAP, tipped, PIN } from '../lib/motion';
import { naira, type Finish } from '../lib/data';
import { Mask } from './Eyes';
import Scene from './Scene';

const SIDES = [{ name: 'The King', eye: '#ffb02e', pool: 60000 }, { name: 'The Brawler', eye: '#35e4ff', pool: 40000 }];
const ROWS = [{ n: 11, size: 7.4, y: 0, o: 0.45 }, { n: 8, size: 11, y: 9, o: 0.75 }, { n: 5, size: 18, y: 22, o: 1 }];
const FIN: Finish[] = ['bone', 'hacker', 'striker', 'boss', 'wanderer', 'brawler', 'king'];
const BET = 500;
// A sample sum: what the other side put in, minus 10%, shared by the size of each winning bet. The licensed company that runs this part will set the real one.
const back = (side: number) => BET + Math.floor((SIDES[1 - side].pool * 0.9 * BET) / (SIDES[side].pool + BET));

export default function Fans() {
  const el = useRef<HTMLElement>(null), [side, setSide] = useState(0);
  const total = SIDES[0].pool + SIDES[1].pool + BET, left = (SIDES[0].pool + (side === 0 ? BET : 0)) / total;

  useGSAP(() => {
    const mm = gsap.matchMedia(), q = gsap.utils.selector(el);
    mm.add(PIN, () => {
      const stage = q('.stage')[0], win = q('.window')[0], p = { t: 0 };
      const draw = () => {
        const w = stage.clientWidth, h = stage.clientHeight, t = p.t, bw = Math.min(w * 0.7, h * 0.62), bh = Math.min(h * 0.62, bw * 1.1), k = 1 - t;
        win.style.clipPath = t > 0.999 ? 'none' : tipped({ x: ((w - bw) / 2) * k, y: ((h - bh) / 2) * k, w: bw + (w - bw) * t, h: bh + (h - bh) * t }, t);
      };
      draw();
      gsap.timeline({ scrollTrigger: { trigger: stage, start: 'top top', end: '+=135%', pin: true, scrub: 0.5, onRefresh: draw } })
        .to(p, { t: 1, duration: 1, ease: 'power2.inOut', onUpdate: draw })
        .from(q('.stands'), { scale: 1.3, duration: 1.2, ease: 'power2.out' }, 0).from(q('.crowd'), { scale: 1.7, yPercent: 30, duration: 1, ease: 'power2.out' }, 0)
        .from(q('.say > *'), { y: 50, autoAlpha: 0, stagger: 0.08, duration: 0.4 }, 0.65).to({}, { duration: 0.5 });
      gsap.to(q('.crowd .mask'), { y: () => gsap.utils.random(-14, -5), rotation: () => gsap.utils.random(-5, 5), duration: () => gsap.utils.random(0.9, 1.9), repeat: -1, yoyo: true, ease: 'sine.inOut', stagger: { each: 0.07, from: 'random' }, scrollTrigger: { trigger: stage, start: 'top bottom', end: '+=250%', toggleActions: 'play pause resume pause' } });
    });
  }, { scope: el });

  let seat = 0;
  return (
    <section ref={el} id="fans" className="fans">
      <div className="stage"><div className="window" data-deep>
        <div className="stands"><Scene name="arena" fx={0.5} alt="" soft /></div>
        <div className="crowd" aria-hidden="true">
          {ROWS.map((r, j) => Array.from({ length: r.n }, (_, i) => {
            const at = (i + 0.5) / r.n, on = at < left ? 0 : 1; seat++;
            return <Mask key={`${j}-${i}`} className={`r${j}`} finish={FIN[(seat * 5) % 7]} eye={SIDES[on].eye} style={{ width: `${r.size}%`, left: `${(at * 100 - r.size / 2 + (j % 2 ? 2 : -1)).toFixed(2)}%`, top: `${r.y + (i % 2) * 2}%`, opacity: r.o, zIndex: j }} />;
          }))}
        </div>
        <div className="say" data-ride="0.38">
          <h2>Fans can back a side</h2>
          <p>Choose who will win before the match starts. A licensed betting company will check your age, hold the money and pay the winners. Not open yet.</p>
          <div>
            <div className="sides" role="group" aria-label="Pick a side in this sample match">
              {SIDES.map((s, i) => <button key={s.name} aria-pressed={side === i} onClick={() => setSide(i)} style={{ ['--eye' as string]: s.eye }}>Back {s.name}</button>)}
            </div>
            <div className="pool" aria-hidden="true"><i style={{ width: `${left * 100}%` }} /></div>
            <p className="back" aria-live="polite">Put {naira(BET)} on {SIDES[side].name}. A win pays back <b>{naira(back(side))}</b> in this sample match.</p>
          </div>
        </div>
      </div></div>
    </section>
  );
}
