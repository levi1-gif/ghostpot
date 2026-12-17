'use client';
import { useRef, useState } from 'react';
import { gsap, ScrollTrigger, useGSAP, folder, mix, opened, MOVE, WIDE, SMALL } from '../lib/motion';
import { tall, wide } from '../lib/art';
import { ENTRY, PLACES, naira, type Finish } from '../lib/data';
import { Mask, PaintedEyes, type Mood } from './Eyes';
import Slip from './Slip';

// Masks circling her: start angle, distance, height, size, which way they face.
const RING: { a: number; r: number; y: number; s: number; flip: number; finish: Finish; eye: string }[] = [
  { a: 0.2, r: 0.5, y: -0.03, s: 0.18, flip: 1, finish: 'hacker', eye: '#b45cff' },
  { a: 1.25, r: 0.58, y: 0.03, s: 0.15, flip: -1, finish: 'boss', eye: '#ff5fa8' },
  { a: 2.3, r: 0.52, y: -0.06, s: 0.18, flip: -1, finish: 'brawler', eye: '#4de8f4' },
  { a: 3.35, r: 0.5, y: 0.02, s: 0.16, flip: -1, finish: 'wanderer', eye: '#7dff5a' },
  { a: 4.3, r: 0.58, y: -0.04, s: 0.15, flip: 1, finish: 'king', eye: '#ffb02e' },
  { a: 5.3, r: 0.54, y: 0.04, s: 0.17, flip: 1, finish: 'striker', eye: '#ff3a2e' }
];

export default function Hero() {
  const el = useRef<HTMLElement>(null), [mood, setMood] = useState<Mood>('calm');

  useGSAP(() => {
    const q = gsap.utils.selector(el), mm = gsap.matchMedia();
    const stage = q('.stage')[0], win = q('.window')[0], cast = q('.cast')[0], masks = q('.ring') as HTMLElement[];
    const orbit = { spread: 1, pull: 1, time: 0 };

    const place = () => {
      const g = cast.offsetWidth, wide = innerWidth > 899 || innerHeight < 501;   // on a wide screen the headline is on the left, so the ring stays clear of it
      RING.forEach((m, i) => {
        const a = m.a + orbit.time * 0.16, deep = Math.sin(a), near = (deep + 1) / 2, size = 0.62 + near * 0.55;
        const c = Math.cos(a), x = c * (c < 0 && wide ? 0.66 : 1) * m.r * g * orbit.spread * orbit.pull, y = (m.y + deep * 0.2 - 0.04) * g + Math.sin(orbit.time * 0.9 + i * 1.7) * g * 0.018;
        masks[i].style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${(Math.sin(orbit.time * 0.5 + i * 2) * 7).toFixed(2)}deg) scale(${(size * m.flip).toFixed(3)},${size.toFixed(3)})`;
        masks[i].style.zIndex = deep > 0.1 ? '3' : '1';
        masks[i].style.opacity = (0.55 + near * 0.45).toFixed(2);
      });
    };
    place();

    mm.add(MOVE, () => {
      let alive = true;
      const step = (_: number, dt: number) => { orbit.time += Math.min(dt, 50) / 1000; place(); };
      const seen = ScrollTrigger.create({ trigger: el.current, start: 'top bottom', end: 'bottom top', onToggle: t => t.isActive ? gsap.ticker.add(step) : gsap.ticker.remove(step) });
      if (seen.isActive) gsap.ticker.add(step);
      const intro = gsap.timeline({ paused: true, defaults: { ease: 'expo.out' } })
        .from(q('.duelist'), { yPercent: 8, scale: 1.16, duration: 1.8 }, 0).from(q('.vista'), { scale: 1.25, duration: 2.2 }, 0)
        .from(orbit, { spread: 2.6, duration: 2.4 }, 0)
        .from(q('h1 i'), { yPercent: 110, duration: 1.2, stagger: 0.1 }, 0.15)
        .from(q('.lede p'), { y: 24, autoAlpha: 0, duration: 0.9 }, 0.6)
        .from(q('.slip'), { y: 120, rotation: 5, autoAlpha: 0, duration: 1.2 }, 0.5);
      opened.then(() => { if (alive) intro.play(); });
      return () => { alive = false; gsap.ticker.remove(step); };
    });

    // scrolling folds the whole scene into a card and uncovers the page behind it
    const fold = (target: (w: number, h: number) => { x: number; y: number; w: number; h: number }, length: string) => {
      const p = { t: 0 };
      const draw = () => {
        const w = stage.clientWidth, h = stage.clientHeight, card = target(w, h), t = p.t, b = mix({ x: 0, y: 0, w, h }, card, t);
        win.style.clipPath = t < 0.001 ? 'none' : folder(b, Math.min(1, t * 1.6), Math.sin(t * Math.PI) * 1.1 + t * 0.35);
        // keep her mask in the middle of the card as it closes in
        const g = cast.offsetWidth, s = 1 + (Math.max(card.w, card.h * 0.82) * 1.28 / g - 1) * t;
        const cx = cast.offsetLeft + g * 0.45, cy = cast.offsetTop + g * 0.42;
        gsap.set(cast, { x: (card.x + card.w * 0.46 - cx) * t, y: (card.y + card.h * 0.47 - cy) * t, scale: s });
        orbit.pull = 1 + t * 0.06;
        gsap.set(q('.vista img'), { scale: 1.06 + t * 0.2 });
      };
      el.current!.classList.add('pinned');
      gsap.timeline({ scrollTrigger: { trigger: stage, start: 'top top', end: length, pin: true, scrub: 0.6, invalidateOnRefresh: true, onRefresh: draw } })
        .to(p, { t: 1, duration: 1, ease: 'power2.inOut', onUpdate: draw }, 0)
        .fromTo(q('h1'), { xPercent: 0, autoAlpha: 1 }, { xPercent: -30, autoAlpha: 0, duration: 0.4, ease: 'power1.in', immediateRender: false }, 0.02)
        .fromTo(q('.lede'), { y: 0, autoAlpha: 1 }, { y: 50, autoAlpha: 0, duration: 0.25, immediateRender: false }, 0)
        .fromTo(q('.slipbox'), { y: 0, autoAlpha: 1 }, { y: 160, autoAlpha: 0, duration: 0.35, ease: 'power1.in', immediateRender: false }, 0)
        .from(q('.about > *'), { y: 70, autoAlpha: 0, duration: 0.45, stagger: 0.1, ease: 'power3.out' }, 0.62)
        .to({}, { duration: 0.2 });
      return () => { el.current?.classList.remove('pinned'); win.style.clipPath = ''; gsap.set(cast, { clearProps: 'transform' }); };
    };
    mm.add(WIDE, () => fold((w, h) => ({ x: w * 0.53, y: h * 0.1, w: w * 0.4, h: h * 0.72 }), '+=130%'));
    mm.add(SMALL, () => fold((w, h) => ({ x: w * 0.06, y: h * 0.09, w: w * 0.88, h: h * (w > 600 ? 0.47 : 0.4) }), '+=100%'));
  }, { scope: el });

  return (
    <section ref={el} id="mask" className="hero">
      <div className="stage">
        <div className="about">
          <h2>Everyone sees the mask. Only GhostPot knows the name.</h2>
          <p>You sign in with Google and put on a mask. Other players and fans only ever see that. GhostPot keeps the real account private, so anyone who cheats can still be caught.</p>
        </div>
        <div className="window" data-deep>
          <div className="vista"><img {...wide('hero-city')} width={1344} height={756} alt="" /></div>
          <div className="cast">
            {RING.map((m, i) => <div className="ring" key={i} style={{ width: `${m.s * 100}%` }}><Mask finish={m.finish} eye={m.eye} /></div>)}
            <div className="duelist">
              <img {...tall('duelist')} width={1024} height={1024} alt="A fighter in a white ghost mask with glowing red eyes, holding up a red coin" fetchPriority="high" />
              <svg viewBox="0 0 1024 1024" aria-hidden="true"><PaintedEyes mood={mood} /></svg>
            </div>
          </div>
          <div className="pitch">
            <h1><span><i>Campus cups.</i></span> <span><i>Winner</i></span> <span><i>gets paid.</i></span></h1>
            <div className="lede"><p>{PLACES} players pay {naira(ENTRY)} each, then play 1v1 <span className="more">on their own phones and consoles </span>until one is left. The winner takes the pot. Fans can back a side.</p></div>
            <div className="slipbox"><Slip onMood={setMood} /></div>
          </div>
        </div>
      </div>
    </section>
  );
}
