'use client';
import { useRef, useState } from 'react';
import { gsap, useGSAP, arrive, folder, mix, PIN } from '../lib/motion';
import { tall, wide } from '../lib/art';
import { ENTRY, FEE, PLACES, POT, PRIZE, naira } from '../lib/data';
import { Mask } from './Eyes';
import Scene from './Scene';

const GOLD = '#ffb02e', CYAN = '#4de8f4', COINS = [0, 1, 2, 3, 4];
const Note = ({ children }: { children: React.ReactNode }) => <p className="note">{children}</p>;

// One cup told as a trip through the world: the King and the Brawler enter, the pot fills, they play, the last one standing is paid.
// Every step is a painted scene, and the camera only ever moves forward through them.
export default function Match() {
  const el = useRef<HTMLElement>(null), [fight, setFight] = useState(false);

  useGSAP(() => {
    const mm = gsap.matchMedia(), q = gsap.utils.selector(el);
    mm.add(PIN, () => {
      el.current!.classList.add('pinned');
      const stage = q('.trip')[0], [face, pot, arena, win] = q('.shot') as HTMLElement[], p = { pot: 0 }, flat = arrive(q('[data-deep]')[0], stage, q('.s-face h3'));
      const W = () => stage.clientWidth, H = () => stage.clientHeight;
      const draw = () => {
        const w = W(), h = H(), t = p.pot;
        pot.style.clipPath = t > 0.999 ? 'none' : folder(mix({ x: w * 0.5, y: h * 0.46, w: 0, h: 0 }, { x: 0, y: 0, w, h }, t), Math.min(1, (1 - t) * 3), (1 - t) * 0.8);
      };
      const count = (sel: string, from: number, to: number) => { const n = { v: from }, node = q(sel)[0]; return gsap.fromTo(n, { v: from }, { v: to, duration: 0.2, ease: 'none', immediateRender: false, onUpdate: () => { node.textContent = naira(Math.round(n.v / 1000) * 1000); } }); };
      const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' }, scrollTrigger: { trigger: stage, start: 'top top', end: '+=470%', pin: true, scrub: 0.5, onRefresh: draw } });
      const words = (shot: string, at: number) => { tl.fromTo(q(`${shot} h3 i`), { yPercent: 130 }, { yPercent: 0, duration: 0.4, stagger: 0.08, ease: 'power3.out' }, at); };
      const note = (shot: string, at: number) => { tl.fromTo(q(`${shot} .note`), { y: 60, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.2, ease: 'power3.out' }, at); };
      const bye = (shot: string, at: number) => { tl.to(q(`${shot} .note`), { y: 60, autoAlpha: 0, duration: 0.12, immediateRender: false }, at); };
      gsap.set([pot, arena, win], { autoAlpha: 0 });
      q('.sum')[0].textContent = '0'; q('.won b')[0].textContent = '0';

      // 1. face to face, each on their own side of the same city. Then the two sides slide apart
      tl.fromTo(q('.half img'), { scale: 1 }, { scale: 1.25, duration: 1.1, ease: 'none' }, 0)
        .to(q('.s-face h3 i'), { yPercent: -130, duration: 0.25, ease: 'power2.in' }, 0.42)
        .to(q('.half.l'), { x: () => -W() * 0.58, duration: 0.6, ease: 'power2.in' }, 0.5).to(q('.half.r'), { x: () => W() * 0.58, duration: 0.6, ease: 'power2.in' }, 0.5)
        .to(q('.foe.l'), { x: () => -W() * 0.66, scale: 1.35, duration: 0.6, ease: 'power2.in' }, 0.46)
        .to(q('.s-face .foe.r'), { x: () => W() * 0.66, scale: 1.35, duration: 0.6, ease: 'power2.in' }, 0.46);
      bye('.s-face', 0.5);
      // 2. the pot opens out of the gap between them, as a folder card
      tl.set(pot, { autoAlpha: 1 }, 0.62).to(p, { pot: 1, duration: 0.5, onUpdate: draw }, 0.62)
        .fromTo(q('.pot .cam'), { scale: 1.25 }, { scale: 1, duration: 1.2, ease: 'power1.out' }, 0.62)
        .fromTo(q('.pot .fg'), { scale: 1.8 }, { scale: 1, duration: 1.2, ease: 'power1.out' }, 0.62).set(face, { autoAlpha: 0 }, 1.13);
      words('.s-pot', 0.9); note('.s-pot', 1.12);
      // both masks drop their coins in
      tl.fromTo(q('.drop-l'), { left: '50%', top: '12%', autoAlpha: 0 }, { keyframes: { left: ['50%', '58%', '65%'], top: ['12%', '0%', '16%'], autoAlpha: [1, 1, 0] }, duration: 0.24, stagger: 0.03, ease: 'none' }, 1.2)
        .add(count('.sum', 0, POT / 2), 1.36)
        .fromTo(q('.drop-r'), { left: '84%', top: '12%', autoAlpha: 0 }, { keyframes: { left: ['84%', '75%', '67%'], top: ['12%', '0%', '16%'], autoAlpha: [1, 1, 0] }, duration: 0.24, stagger: 0.03, ease: 'none' }, 1.46)
        .add(count('.sum', POT / 2, POT), 1.62)
        .fromTo(q('.fire'), { scale: 0.8, opacity: 0.35 }, { scale: 1.2, opacity: 0.9, duration: 0.5 }, 1.34);
      // 3. through the fire and out over the arena
      bye('.s-pot', 1.94);
      tl.to(q('.pot .cam'), { scale: 5, duration: 0.42, ease: 'power3.in' }, 1.94).to(q('.pot .fg'), { scale: 3.4, yPercent: 60, duration: 0.3, ease: 'power2.in' }, 1.94)
        .fromTo(q('.flash'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.14, ease: 'none' }, 2.2)
        .set(arena, { autoAlpha: 1 }, 2.36).set(pot, { autoAlpha: 0 }, 2.36)
        .to(q('.flash'), { autoAlpha: 0, duration: 0.26, ease: 'none' }, 2.37)
        .fromTo(q('.s-arena .cam'), { scale: 1.8 }, { scale: 1, duration: 0.6, ease: 'power3.out' }, 2.34)
        .fromTo(q('.s-arena .fg'), { scale: 2.4 }, { scale: 1, duration: 0.8, ease: 'power3.out' }, 2.34);
      words('.s-arena', 2.5); note('.s-arena', 2.7);
      // they go for each other
      tl.fromTo(q('.tag-l'), { left: '37.5%', rotation: -8 }, { left: '43.5%', rotation: 10, duration: 0.5, ease: 'power2.in' }, 2.95)
        .fromTo(q('.tag-r'), { left: '57%', rotation: 8 }, { left: '51.5%', rotation: -10, duration: 0.5, ease: 'power2.in' }, 2.95);
      bye('.s-arena', 3.2);
      // 4. the camera keeps going, the arena falls away out of focus and the winner steps up in front of it
      tl.to(q('.s-arena h3 i'), { yPercent: -130, duration: 0.25, ease: 'power2.in', immediateRender: false }, 3.14)
        .to(q('.s-arena .cam'), { scale: 1.7, duration: 1.3, ease: 'power1.inOut' }, 3.12).to(q('.s-arena .fg'), { scale: 2.6, yPercent: 60, duration: 0.5, ease: 'power2.in' }, 3.12)
        .to(q('.tag-l, .tag-r'), { autoAlpha: 0, duration: 0.15 }, 3.42)
        .set(win, { autoAlpha: 1 }, 3.36).fromTo(q('.s-win .shade'), { opacity: 0 }, { opacity: 1, duration: 0.4, ease: 'none' }, 3.36)
        .fromTo(q('.s-win .foe'), { yPercent: 105, scale: 1.25 }, { yPercent: 0, scale: 1, duration: 0.65, ease: 'power3.out' }, 3.38)
        .fromTo(q('.won'), { yPercent: 60, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.3, ease: 'power3.out' }, 3.56).add(count('.won b', 0, PRIZE), 3.6)
        .fromTo(q('.rain i'), { y: () => -H() * 0.2, rotation: 0 }, { y: () => H() * 1.2, rotation: 260, duration: 0.9, stagger: { each: 0.035, from: 'random' }, ease: 'power1.in' }, 3.5);
      words('.s-win', 3.66); note('.s-win', 3.9);
      tl.to({}, { duration: 0.5 }, 4.4);
      tl.eventCallback('onUpdate', () => setFight(tl.time() > 2.85));
      draw();
      gsap.to(q('.breathe'), { opacity: 0.6, duration: 0.9, repeat: -1, yoyo: true, ease: 'sine.inOut', scrollTrigger: { trigger: stage, start: 'top bottom', end: '+=560%', toggleActions: 'play pause resume pause' } });
      return () => { el.current?.classList.remove('pinned'); flat(); pot.style.clipPath = ''; q('.sum')[0].textContent = naira(POT); q('.won b')[0].textContent = naira(PRIZE); };
    });
  }, { scope: el });

  return (
    <section ref={el} id="match" className="match">
      <div className="trip"><div data-deep>
        <h2 className="sr">How a cup works</h2>
        <div className="shot s-face">
          <div className="half l"><img {...wide('city-coral')} width={1344} height={756} alt="" loading="lazy" /></div>
          <div className="half r"><img {...wide('city-teal')} width={1344} height={756} alt="" loading="lazy" /></div>
          <h3><span><i>Enter</i></span> <span><i>the cup</i></span></h3>
          <div className="foe l"><img {...tall('king-cut')} width={1024} height={1024} alt="The King, in a crown and a black and gold mask, holding up a coin" loading="lazy" /></div>
          <div className="foe r"><img {...tall('brawler-cut')} width={1024} height={1134} alt="The Brawler, with a steel fist and a cracked mask" loading="lazy" /></div>
          <Note>Pick your game and pay {naira(ENTRY)} to take one of the {PLACES} places. The draw decides who you meet.</Note>
        </div>
        <div className="shot s-pot">
          <Scene name="pot" fx={0.66} alt="A giant burning pot standing on mountains above the clouds" words={<h3><span><i>Lock</i></span> <span><i>the pot</i></span></h3>}>
            <div className="breathe"><i className="fire" /></div>
            <b className="sum" aria-hidden="true">{naira(POT)}</b>
            <Mask className="flip giver-l" finish="king" eye={GOLD} /><Mask className="giver-r" finish="brawler" eye={CYAN} />
            {COINS.map(i => <i key={i} className="coin drop-l" />)}{COINS.map(i => <i key={i} className="coin drop-r" />)}
          </Scene>
          <Note>All {PLACES} players pay before the first match, so the prize is already there. If the cup does not fill up, everybody gets their money back.</Note>
        </div>
        <div className="shot s-arena">
          <Scene name="arena" fx={0.5} alt="Two fighters facing each other in a stone arena chained between cliffs" words={<h3><span><i>Play your</i></span> <span><i>game</i></span></h3>}>
            <div className="tag-l"><Mask className="flip" finish="king" eye={GOLD} mood={fight ? 'angry' : 'calm'} /></div><div className="tag-r"><Mask finish="brawler" eye={CYAN} mood={fight ? 'angry' : 'calm'} /></div>
          </Scene>
          <Note>Play on your own phone or console, and record it. Win and you go through. Lose and you are out.</Note>
        </div>
        <div className="shot s-win">
          <i className="shade" />
          <div className="foe r"><img {...tall('brawler-cut')} width={1024} height={1134} alt="" loading="lazy" /></div>
          <div className="rain" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} className="coin" style={{ left: `${(i * 37 + 6) % 97}%`, scale: String(0.8 + ((i * 7) % 5) * 0.28) }} />)}</div>
          <div className="over" data-ride="0.38"><div className="prize"><p className="won" aria-hidden="true"><b>{naira(PRIZE)}</b></p><h3><span><i>Winner</i></span> <span><i>gets paid</i></span></h3></div>
          <Note>The last player standing gets the pot, and GhostPot keeps {FEE * 100}%. If two players disagree about a score, a referee checks the recordings.</Note></div>
        </div>
        <i className="flash" aria-hidden="true" />
      </div></div>
    </section>
  );
}
