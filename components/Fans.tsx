'use client';
import { useRef, useState } from 'react';
import { gsap, ScrollTrigger, useGSAP, close, arrive, hold, own, ride, MOVE, PIN } from '../lib/motion';
import { coins, type Finish } from '../lib/data';
import { Mask } from './Eyes';
import Scene, { Cuts, Lines } from './Scene';

const SIDES = [{ name: 'The King', eye: '#ffb02e', got: 350 }, { name: 'The Brawler', eye: '#35e4ff', got: 250 }];
const ROWS = [{ n: 11, size: 7.4, y: 0, o: 0.45 }, { n: 8, size: 11, y: 9, o: 0.75 }, { n: 5, size: 18, y: 22, o: 1 }];
const FIN: Finish[] = ['bone', 'hacker', 'striker', 'boss', 'wanderer', 'brawler', 'king'];
const ONE = 50;   // one press of a button in this sample

export default function Fans() {
  const el = useRef<HTMLElement>(null), [got, setGot] = useState(SIDES.map(s => s.got)), [last, setLast] = useState<number | null>(null);
  const left = got[0] / (got[0] + got[1]);
  // a press throws coins over the crowd, and the eyes of that player's fans light up
  const give = (i: number) => {
    setGot(g => g.map((n, j) => (j === i ? n + ONE : n))); setLast(i);
    if (!matchMedia(MOVE).matches) return;
    const q = gsap.utils.selector(el);
    q('.toss .coin').forEach((c, n) => gsap.fromTo(c, { x: 0, y: 0, autoAlpha: 1, scale: 1 }, { x: gsap.utils.random(-130, 130), y: gsap.utils.random(-330, -190), autoAlpha: 0, scale: 0.6, duration: gsap.utils.random(0.8, 1.2), delay: n * 0.04, ease: 'power2.out', overwrite: true }));
  };

  useGSAP(() => {
    const mm = gsap.matchMedia(), q = gsap.utils.selector(el);
    mm.add(PIN, () => {
      const stage = q('.stage')[0];
      arrive(q('.window')[0] as HTMLElement, stage as HTMLElement);
      const mine = own(), near = gsap.timeline({ defaults: { ease: 'none' }, ...(mine ? { paused: true } : { scrollTrigger: { trigger: stage, start: 'top bottom', end: 'top top', scrub: close() } }) })
        .from(q('.stands'), { scale: 1.3 }, 0).from(q('.crowd'), { scale: 1.45, yPercent: 24 }, 0), off = mine ? ride(near, stage, { from: 'entry 0%', to: 'entry 100%' }) : () => {};
      // the painting comes up clear, and goes dark behind the words as they come in
      const words = gsap.timeline({ scrollTrigger: { trigger: stage, start: 'top 42%', toggleActions: 'play none none reverse' } });
      if (!mine) words.fromTo(q('.window'), { '--shade': 0 }, { '--shade': 1, duration: 0.5, ease: 'none' }, 0);
      words.from(q('.say'), { autoAlpha: 0, duration: 0.4, ease: 'none' }, 0)
        .from(q('.say > *'), { y: 50, stagger: 0.08, duration: 0.7, ease: 'power3.out' }, 0);
      // on a phone it is not held: nothing would move while you scroll, and the crowd bobs by itself there (app/phone.css)
      if (mine) { ScrollTrigger.create({ trigger: stage, start: 'top 42%', onEnter: () => q('.window')[0].classList.add('dusk'), onLeaveBack: () => q('.window')[0].classList.remove('dusk') }); return off; }
      ScrollTrigger.create(hold(stage as HTMLElement, 0.55));
      gsap.to(q('.tier'), { y: i => -6 - i * 5, rotation: i => (i % 2 ? 0.6 : -0.6), duration: i => 1.5 - i * 0.2, repeat: -1, yoyo: true, ease: 'sine.inOut', stagger: 0.3, scrollTrigger: { trigger: stage, start: 'top bottom', end: '+=250%', toggleActions: 'play pause resume pause' } });
    });
  }, { scope: el });

  let seat = 0;
  return (
    <section ref={el} id="fans" className="fans">
      <Lines v={[30, 52]} h={[12]} />
      <div className="track"><div className="stage"><div className="window" data-deep>
        <div className="stands"><Scene name="arena" fx={0.5} alt="" soft phone="arena-soft" /></div>
        <div className="crowd" aria-hidden="true">
          {ROWS.map((r, j) => <div key={j} className="tier" style={{ zIndex: j, opacity: r.o }}>{Array.from({ length: r.n }, (_, i) => {
            const at = (i + 0.5) / r.n, on = at < left ? 0 : 1; seat++;
            return <Mask key={i} finish={FIN[(seat * 5) % 7]} eye={SIDES[on].eye} style={{ width: `${r.size}%`, left: `${(at * 100 - r.size / 2 + (j % 2 ? 2 : -1)).toFixed(2)}%`, top: `${r.y + (i % 2) * 2}%` }} />;
          })}</div>)}
        </div>
        <div className="say" data-fade>
          <i className="ln h" /><h2>Watch live and send gifts</h2>
          <p>Players stream their matches on the <a href="/watch">Watch page</a>. Anybody can watch for free and talk next to the match. <b>Gifts are coming soon.</b> You will buy gift coins and send them to a player you like, and they can turn them into money.</p>
          <div>
            <div className={last === null ? 'sides' : 'sides thrown'} role="group" aria-label="Try sending a pretend gift">
              {SIDES.map((s, i) => <button key={s.name} type="button" className={last === i ? 'on' : ''} onClick={() => give(i)} style={{ ['--eye' as string]: s.eye }}>Gift {s.name}</button>)}
              <span className="toss" aria-hidden="true">{Array.from({ length: 7 }, (_, i) => <i key={i} className="coin" />)}</span>
            </div>
            <div className="pool" aria-hidden="true"><i style={{ width: `${left * 100}%` }} /></div>
            <p className="back" aria-live="polite">{last === null ? 'Try it. These coins are pretend.' : <>{SIDES[last].name} has <b>{coins(got[last])}</b> now. These coins are pretend.</>}</p>
          </div>
        </div>
        <Cuts />
      </div></div></div>
    </section>
  );
}
