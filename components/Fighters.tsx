'use client';
import { useRef, useState } from 'react';
import { gsap, useGSAP, follow, lag, arrive, hold, own, ride, PIN } from '../lib/motion';
import { card, wide } from '../lib/art';
import { FIGHTERS } from '../lib/data';
import { HOW_MANY } from '../lib/look';
import { PaintedEyes } from './Eyes';
import { EDGE } from './Ghost';
import { Cuts, Lines, Upright } from './Scene';

export default function Fighters() {
  const el = useRef<HTMLElement>(null), [now, setNow] = useState(0);
  useGSAP(() => {
    const mm = gsap.matchMedia(), q = gsap.utils.selector(el);
    mm.add(PIN, () => {
      el.current!.classList.add('pinned');
      const cards = q('.card') as HTMLElement[], p = { at: 0 }, stage = q('.stage')[0] as HTMLElement, last = cards.length - 1;
      arrive(q('[data-deep]')[0] as HTMLElement, stage, q('header, .who'));
      // Every card stays 24px inside the frame's lines, like the hero's fan, and the chosen one is a fifth bigger. As many stand side by side as fit
      // (two each side on a computer, fewer on a narrow screen), and the ones further out fade away before they reach a line.
      let w = 0, h = 0, fit = { mid: 0, half: 0, k: 2, gap: 0, f: 1 };
      const size = (d: number) => 1 + 0.2 * Math.max(0, 1 - Math.abs(d)) - Math.min(Math.abs(d) * 0.08, 0.24);
      const half = (d: number, f: number) => { const a = (Math.abs(d) * 5.5 * Math.PI) / 180; return size(d) * f * ((w / 2) * Math.cos(a) + (h / 2) * Math.sin(a)); };   // half the width of a tilted card
      const measure = () => {
        w = cards[0].offsetWidth; h = cards[0].offsetHeight;
        const page = document.documentElement.clientWidth, xs = [...document.querySelectorAll<HTMLElement>('.bar > .ln.v')].filter(l => l.getClientRects().length).map(l => l.getBoundingClientRect());
        const left = Math.max(0, ...xs.filter(r => r.left < page / 2).map(r => r.right)) + 24, right = Math.min(page, ...xs.filter(r => r.left > page / 2).map(r => r.left)) - 24, room = (right - left) / 2, mid = (left + right) / 2 - page / 2;
        // k cards each side, f how much smaller they all get to fit, gap how far apart they stand. Two each side if they fit nearly as they are, else one, else the chosen card alone
        const take = (k: number, least: number) => { const f = Math.min(1, room / (k * least * w + 0.1 * w + half(k, 1))); return { mid, half: room, k, f, gap: Math.min(1.1 * w, (room / f - half(k, 1) - 0.1 * w) / k) }; };
        const two = take(2, 0.85), one = take(1, 0.6);
        fit = two.f >= 0.9 ? two : one.f >= 0.7 ? one : { mid, half: room, k: 0, f: Math.min(1, room / half(0, 1)), gap: w };
      };
      const draw = () => {
        const { mid, half: room, k, gap, f } = fit;
        gsap.set(q('.far'), { xPercent: -14 * p.at / (cards.length - 1) });   // the scene behind drifts slower than the cards
        cards.forEach((c, i) => {
          const n = cards.length, d = ((((i - p.at + n / 2) % n) + n) % n) - n / 2, a = Math.abs(d), out = Math.min(f * (a * gap + Math.min(a, 1) * 0.1 * w), Math.max(0, room - half(d, f)));
          // one that leaves stays solid until it is nearly gone, so two faces never mix, and it stops sinking, so it never reaches the bottom line
          gsap.set(c, { x: mid + Math.sign(d) * out, y: Math.min(a, Math.max(k, 1)) ** 2 * w * 0.055 * f, rotation: d * 5.5, scale: size(d) * f, autoAlpha: gsap.utils.clamp(0, 1, (k + 1 - a) * 4), zIndex: 20 - Math.round(a) });
        });
      };
      measure();
      draw();
      // the first and the last fighter each get a moment before anything moves on
      const mine = own(), held = hold(stage, (last + 1.2) * 0.52, 2.4), t = gsap.timeline(mine ? { paused: true } : { scrollTrigger: { ...held, scrub: lag(), onRefresh: () => { measure(); draw(); } } })
        .to({}, { duration: 0.4 });
      // one at a time: each fighter comes to the middle and stands there for a moment before the next one
      for (let i = 1; i <= last; i++) t.to(p, { at: i, duration: 0.62, ease: 'power2.inOut', onUpdate: () => { draw(); if (!mine) setNow(Math.round(p.at)); } }).to({}, { duration: 0.38 });
      t.to({}, { duration: 0.4 });
      const off = mine ? ride(t, held.trigger, { more: [...cards, ...q('.far')] }) : () => {}; if (mine) follow(held.trigger, at => setNow(gsap.utils.clamp(0, last, Math.floor(at * t.duration() + 0.29))));
      gsap.from(q('.arc'), { yPercent: 35, rotation: 8, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: stage, start: 'top 60%' } });
      return () => { off(); el.current?.classList.remove('pinned'); gsap.set(cards, { clearProps: 'transform,zIndex,opacity,visibility' }); };
    });
  }, { scope: el });
  return (
    <section ref={el} id="characters" className="fighters">
      <Lines v={[34, 52]} h={[22]} />
      <div className="track"><div className="stage"><div data-deep>
        <Upright name="green-bowl"><img className="far" {...wide('green-bowl')} width={1344} height={756} alt="" loading="lazy" /></Upright>
        <header data-fade><h2>{HOW_MANY.toLocaleString('en')} different ghosts</h2><p>This is who people see when you play. Pick a fighter, then <a className="mend" href="/characters">make it yours</a>. Nobody else can have your ghost name.</p></header>
        <div className="arc">
          {FIGHTERS.map((f, i) => (
            <figure className={i === now ? 'card on' : 'card'} key={f.name} style={{ ['--eye' as string]: f.eye, ['--glow' as string]: `url(/art/glow-${f.art}.webp)` }}>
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
