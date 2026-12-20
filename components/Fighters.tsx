'use client';
import { useRef, useState } from 'react';
import { gsap, useGSAP, lag, arrive, hold, PIN } from '../lib/motion';
import { card, wide } from '../lib/art';
import { FIGHTERS } from '../lib/data';
import { HOW_MANY } from '../lib/look';
import { PaintedEyes } from './Eyes';
import { EDGE } from './Ghost';
import { Cuts, Lines } from './Scene';

export default function Fighters() {
  const el = useRef<HTMLElement>(null), [now, setNow] = useState(0);
  useGSAP(() => {
    const mm = gsap.matchMedia(), q = gsap.utils.selector(el);
    mm.add(PIN, () => {
      el.current!.classList.add('pinned');
      const cards = q('.card') as HTMLElement[], p = { at: 0 }, stage = q('.stage')[0] as HTMLElement, last = cards.length - 1;
      arrive(q('[data-deep]')[0] as HTMLElement, stage, q('header, .who'));
      let w = cards[0].offsetWidth;
      const draw = () => {
        const gap = w * 1.1;
        gsap.set(q('.far'), { xPercent: -14 * p.at / (cards.length - 1) });   // the scene behind drifts slower than the cards
        cards.forEach((c, i) => { const n = cards.length, d = ((((i - p.at + n / 2) % n) + n) % n) - n / 2; gsap.set(c, { x: d * gap, y: d * d * w * 0.055, rotation: d * 5.5, scale: 1 - Math.min(Math.abs(d) * 0.08, 0.24), zIndex: 20 - Math.round(Math.abs(d)) }); });
      };
      draw();
      // the first and the last fighter each get a moment before anything moves on
      const t = gsap.timeline({ scrollTrigger: { ...hold(stage, (last + 1.2) * 0.52), scrub: lag(), onRefresh: () => { w = cards[0].offsetWidth; draw(); } } })
        .to({}, { duration: 0.4 });
      // one at a time: each fighter comes to the middle and stands there for a moment before the next one
      for (let i = 1; i <= last; i++) t.to(p, { at: i, duration: 0.62, ease: 'power2.inOut', onUpdate: () => { draw(); setNow(Math.round(p.at)); } }).to({}, { duration: 0.38 });
      t.to({}, { duration: 0.4 });
      gsap.from(q('.arc'), { yPercent: 35, rotation: 8, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: stage, start: 'top 60%' } });
      return () => { el.current?.classList.remove('pinned'); gsap.set(cards, { clearProps: 'transform,zIndex' }); };
    });
  }, { scope: el });
  return (
    <section ref={el} id="characters" className="fighters">
      <Lines v={[33, 66]} h={[22]} />
      <div className="track"><div className="stage"><div data-deep>
        <img className="far" {...wide('green-bowl')} width={1344} height={756} alt="" loading="lazy" />
        <header data-fade><h2>{HOW_MANY.toLocaleString('en')} different ghosts</h2><p>This is who people see when you play. Pick a fighter, then <a className="mend" href="/characters">make it yours</a>. Nobody else can have your ghost name.</p></header>
        <div className="arc">
          {FIGHTERS.map((f, i) => (
            <figure className={i === now ? 'card on' : 'card'} key={f.name} style={{ ['--eye' as string]: f.eye }}>
              <div className="face" style={{ background: f.ground }}><div className="duelist"><img {...card(f.art)} width={1024} height={1024} alt="" loading="lazy" />{f.art === 'duelist' && <svg viewBox="0 0 1024 1024" aria-hidden="true"><PaintedEyes /></svg>}</div></div>
              <svg className="neon" viewBox="0 0 100 125" aria-hidden="true"><polygon points={EDGE} /><polygon points={EDGE} /></svg>
              <figcaption>{f.name}</figcaption>
            </figure>
          ))}
        </div>
        <p className="who" data-fade aria-hidden="true" style={{ ['--eye' as string]: FIGHTERS[now].eye }}><b key={now}>{FIGHTERS[now].name}</b><span>{FIGHTERS[now].line}</span></p>
        <Cuts />
      </div></div></div>
    </section>
  );
}
