'use client';
import { useRef, useState } from 'react';
import { gsap, ScrollSmoother, useGSAP, openUp, trip, MOVE } from '../lib/motion';
import { card, face, wide } from '../lib/art';
import { DECK } from '../lib/deck';
import { FIGHTERS } from '../lib/data';
import { bodyArt } from '../lib/look';
import { PaintedEyes } from './Eyes';

// What the opening needs before it can be shown: the city, the ghosts in front of it and their masks.
const NEED = ['city-bg', 'city-mid', 'city-fg', ...new Set(DECK.flatMap(l => [bodyArt(l.body).slice(5, -5), 'mask-' + FIGHTERS[l.mask].mask]))];
// where the two eyes sit on the painted mask, in its own measurements: middle, half width, half height
const EYES = [[449, 338, 40, 78], [306, 345, 25, 72]];

// One small mask in the dark. Its eyes fill with light as the site loads, it blinks, and the light pours out and becomes the first page.
export default function Loader() {
  const el = useRef<HTMLDivElement>(null), [gone, setGone] = useState(trip.count > 0);

  useGSAP((_, contextSafe) => {
    if (gone) { openUp(); return; }
    const box = el.current!, q = gsap.utils.selector(el), root = document.documentElement;
    const done = () => { root.classList.remove('loading'); ScrollSmoother.get()?.paused(false); setGone(true); };
    if (!matchMedia(MOVE).matches) { openUp(); done(); return; }
    root.classList.add('loading'); ScrollSmoother.get()?.paused(true); scrollTo(0, 0);

    let loaded = 0, left = false;
    NEED.forEach(n => { const i = new Image(); i.onload = i.onerror = () => { loaded++; }; const a = n.startsWith('mask') ? face(n) : n.startsWith('city') ? wide(n) : card(n); i.sizes = a.sizes; i.srcset = a.srcSet; i.src = a.src; });

    const num = q('.pct')[0], show = { v: 0 }, begun = performance.now();
    gsap.from(q('.sleeper'), { y: 26, autoAlpha: 0, duration: 0.5, ease: 'power3.out' });
    const tick = contextSafe!(() => {
      // never shorter than a blink, never longer than six seconds, however slow the connection is
      const past = performance.now() - begun, goal = Math.min(past > 6000 ? 1 : loaded / NEED.length, past / 800) * 100;
      show.v += (goal - show.v) * 0.2; if (goal >= 100 && show.v > 98.5) show.v = 100;
      num.textContent = String(Math.floor(show.v));
      gsap.set(q('.fill'), { attr: { y: 420 - show.v * 1.62 } });
      if (show.v === 100) leave();
    });
    gsap.ticker.add(tick);

    const leave = contextSafe!(() => {
      if (left) return; left = true; gsap.ticker.remove(tick);
      const r = q('.near')[0].getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const far = Math.max(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) / (r.width / 2), 1) * 1.15;
      gsap.set(q('.light'), { left: r.left, top: r.top, width: r.width, height: r.height });
      gsap.timeline({ onComplete: done })
        .set(q('.fill'), { attr: { y: 240 } }).to(num, { autoAlpha: 0, duration: 0.15 }, 0)
        // a blink, then the light
        .to(q('.eye'), { scaleY: 0.04, duration: 0.08, ease: 'power2.in', transformOrigin: '50% 50%' }, 0).to(q('.eye'), { scaleY: 1, duration: 0.12, ease: 'power2.out', transformOrigin: '50% 50%' }, 0.09)
        .to(q('.sleeper'), { scale: 1.12, duration: 0.3, ease: 'power2.in' }, 0.2)
        .fromTo(q('.light.a'), { scale: 0, autoAlpha: 1 }, { scale: far, duration: 0.55, ease: 'power3.in' }, 0.22)
        .fromTo(q('.light.b'), { scale: 0, autoAlpha: 1 }, { scale: far, duration: 0.55, ease: 'power3.in' }, 0.32)
        .call(openUp, [], 0.8).set(box, { backgroundColor: 'transparent' }, 0.87).set(q('.sleeper, .light.a'), { autoAlpha: 0 }, 0.87).to(box, { opacity: 0, duration: 0.45, ease: 'power1.inOut' }, 0.88);
    });
    box.addEventListener('click', leave);
    return () => { gsap.ticker.remove(tick); box.removeEventListener('click', leave); root.classList.remove('loading'); };
  }, { scope: el });

  if (gone) return null;
  return (
    <div ref={el} id="loader" role="status" aria-label="Loading GhostPot">
      <div className="sleeper">
        <img {...face('mask-bone', '300px')} width={344} height={462} alt="" />
        <svg viewBox="268 150 344 462" aria-hidden="true">
          <defs><clipPath id="sockets">{EYES.map(([x, y, w, h]) => <ellipse key={x} cx={x} cy={y} rx={w} ry={h} />)}</clipPath></defs>
          <g clipPath="url(#sockets)"><g className="eye"><rect className="fill" x="268" y="420" width="344" height="200" /></g></g>
          <ellipse className="near" cx={EYES[0][0]} cy={EYES[0][1]} rx={EYES[0][2]} ry={EYES[0][3]} fill="none" />
          <g className="awake"><PaintedEyes /></g>
        </svg>
      </div>
      <b className="pct" aria-hidden="true">0</b>
      <i className="light a" /><i className="light b" />
    </div>
  );
}
