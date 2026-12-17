'use client';
import { useRef, useState } from 'react';
import { gsap, ScrollSmoother, useGSAP, openUp, trip, MOVE } from '../lib/motion';
import { tall, wide } from '../lib/art';
import { Mask } from './Eyes';

// What the first screens need before they can be shown.
const NEED = ['duelist', 'king-cut', 'mask-bone', 'mask-king', 'mask-hacker', 'mask-boss', 'mask-brawler', 'mask-wanderer', 'mask-striker', 'city-coral', 'city-teal', 'hero-city', 'brawler-cut', 'pot-solo'];
const EYE = { rx: 44, ry: 76 };

// Two ghosts stand back to back and drop their coins into the pot. The gold in the pot is the real loading progress.
// At 100 they turn on each other, and the camera flies through the pot's eye into the site.
export default function Loader() {
  const el = useRef<HTMLDivElement>(null), [face, setFace] = useState(false), [gone, setGone] = useState(trip.count > 0);

  useGSAP((_, contextSafe) => {
    if (gone) { openUp(); return; }
    const box = el.current!, q = gsap.utils.selector(el), root = document.documentElement;
    const done = () => { root.classList.remove('loading'); ScrollSmoother.get()?.paused(false); setGone(true); };
    if (!matchMedia(MOVE).matches) { openUp(); done(); return; }
    root.classList.add('loading'); ScrollSmoother.get()?.paused(true); scrollTo(0, 0);

    let loaded = 0, over = false, left = false;
    NEED.forEach(n => { const i = new Image(); i.onload = i.onerror = () => { loaded++; }; const a = /city/.test(n) ? wide(n) : /duelist|-cut/.test(n) ? tall(n) : null; if (a) { i.sizes = a.sizes; i.srcset = a.srcSet; } i.src = `/art/${n}.webp`; });

    const num = q('.pct')[0], show = { v: 0 }, begun = performance.now(), clock = gsap.globalTimeline.time(), least = 2500;
    const tick = contextSafe!(() => {
      const real = performance.now() - begun > 12000 ? 1 : loaded / NEED.length, goal = Math.min(real, (gsap.globalTimeline.time() - clock) * 1000 / least) * 100;
      show.v += (goal - show.v) * 0.14; if (goal >= 100 && show.v > 99.2) show.v = 100;
      num.textContent = String(Math.floor(show.v));
      gsap.set(q('.level'), { y: 434 - show.v * 1.8 });
      if (show.v === 100 && !over) { over = true; gsap.ticker.remove(tick); finish(); }
    });
    gsap.ticker.add(tick);

    let toss: gsap.core.Timeline | undefined;
    {
      gsap.timeline({ defaults: { ease: 'expo.out' } })
        .from(q('.duel'), { yPercent: 30, duration: 1, stagger: 0.08 }, 0).from(q('.ldpot'), { yPercent: 130, duration: 0.9 }, 0.1)
        // the masks drop in and lock on
        .fromTo(q('.worn'), { y: '-75svh', rotation: i => (i ? 160 : -160), autoAlpha: 1 }, { y: 0, rotation: 0, duration: 0.5, stagger: 0.18, ease: 'power3.in' }, 0.25)
        .fromTo(q('.worn .painted'), { opacity: 0 }, { opacity: 1, duration: 0.12, stagger: 0.18, ease: 'none' }, 0.78)
        .fromTo(q('.lit'), { opacity: 0 }, { opacity: 1, duration: 0.35, stagger: 0.18, ease: 'power2.out' }, 0.75)
        .fromTo(q('.duel'), { scale: 1 }, { keyframes: { scale: [1, 1.035, 1] }, duration: 0.3, stagger: 0.18, ease: 'none' }, 0.75);
      const fling = (n: number) => gsap.timeline()
        .to(q('.duel')[n], { keyframes: { y: [0, -14, 0], rotation: [0, n ? -2.5 : 2.5, 0] }, duration: 0.4, ease: 'none' }, 0)
        .fromTo(q('.penny')[n], { left: n ? '58.6%' : '41.4%', top: '60%', autoAlpha: 1, rotation: 0 }, { keyframes: { left: n ? ['58.6%', '54%', '50.6%'] : ['41.4%', '46%', '49.4%'], top: ['60%', '44%', '72%'] }, rotation: n ? -400 : 400, duration: 0.5, ease: 'power1.in', immediateRender: false }, 0)
        .set(q('.penny')[n], { autoAlpha: 0 }).to(q('.ldpot'), { keyframes: { scaleY: [1, 0.94, 1], scaleX: [1, 1.04, 1] }, duration: 0.26, ease: 'none', transformOrigin: '50% 100%' }, 0.48);
      toss = gsap.timeline({ repeat: -1, delay: 1.2 }).add(fling(0), 0).add(fling(1), 0.36).to({}, { duration: 0.02 }, 0.72);
    }

    const finish = contextSafe!(() => {
      toss?.kill(); gsap.set(q('.penny'), { autoAlpha: 0 });
      const out = gsap.timeline();
      {
        setFace(true);
        // they turn round
        out.to(q('.duel'), { scaleX: -1, y: 0, rotation: 0, duration: 0.34, ease: 'power3.inOut' }, 0.05)
          .to(q('.duel.a'), { x: '3%', duration: 0.3, ease: 'power2.out' }, 0.4).to(q('.duel.b'), { x: '-3%', duration: 0.3, ease: 'power2.out' }, 0.4)
          .to(q('.ldpot'), { keyframes: { rotation: [0, -4, 4, -3, 3, 0] }, duration: 0.4, ease: 'none', transformOrigin: '50% 100%' }, 0.36)
          .to(num, { autoAlpha: 0, duration: 0.2 }, 0.5);
      }
      out.call(() => leave(), [], 0.95);
    });

    const leave = contextSafe!(() => {
      if (left) return; left = true; over = true; gsap.ticker.remove(tick); toss?.kill();
      const cam = q('.ldcam')[0], r = q('.port')[0].getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const far = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy) * EYE.rx / EYE.ry), p = { z: 0, h: 0 };
      gsap.set(cam, { transformOrigin: `${cx}px ${cy}px` }); box.classList.add('open');
      const draw = () => {
        const s = 1 + (far * 1.1 / (r.width / 2) - 1) * p.z, w = r.width / 2 * s * p.h;
        cam.style.transform = `scale(${s})`;
        box.style.setProperty('--hole', `${w.toFixed(1)}px ${(w * EYE.ry / EYE.rx).toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px`);
      };
      draw();
      gsap.timeline({ onComplete: done }).to(p, { h: 1, duration: 0.38, ease: 'power2.out', onUpdate: draw }, 0).to(p, { z: 1, duration: 1.05, ease: 'expo.in', onUpdate: draw }, 0.08).call(openUp, [], 0.62);
    });
    box.addEventListener('click', leave);
    return () => { gsap.ticker.remove(tick); toss?.kill(); box.removeEventListener('click', leave); root.classList.remove('loading'); };
  }, { scope: el });

  if (gone) return null;
  return (
    <div ref={el} id="loader" role="status" aria-label="Loading GhostPot">
      <div className="ldcam">
        <b className="pct" aria-hidden="true">0</b>
        <div className="duel a"><img className="dim" src="/art/duelist.webp" width={1024} height={1024} alt="" /><img className="lit" src="/art/duelist.webp" width={1024} height={1024} alt="" /><Mask className="worn" finish="bone" eye="#ff3048" mood={face ? 'angry' : 'calm'} /></div>
        <div className="duel b"><div className="flip"><img className="dim" src="/art/king-cut.webp" width={1024} height={1024} alt="" /><img className="lit" src="/art/king-cut.webp" width={1024} height={1024} alt="" /><Mask className="worn" finish="king" eye="#ffb02e" mood={face ? 'angry' : 'calm'} /></div></div>
        <i className="coin penny ruby" /><i className="coin penny" />
        <div className="ldpot">
          <img src="/art/pot-solo.webp" width={640} height={691} alt="" />
          <svg viewBox="0 0 640 691" aria-hidden="true">
            <defs><clipPath id="ldeyes">{[238, 402].map(x => <ellipse key={x} cx={x} cy="352" rx={EYE.rx} ry={EYE.ry} />)}</clipPath></defs>
            {[238, 402].map(x => <ellipse key={x} className="socket" cx={x} cy="352" rx={EYE.rx + 7} ry={EYE.ry + 8} />)}
            {[238, 402].map(x => <ellipse key={x} className={x > 300 ? 'port' : ''} fill="#0b080d" cx={x} cy="352" rx={EYE.rx} ry={EYE.ry} />)}
            <g clipPath="url(#ldeyes)"><g className="level"><path fill="#ff9d1f" d="M0 8Q80 -14 160 8T320 8T480 8T640 8V320H0Z" /><path fill="#ffd061" d="M0 22Q80 0 160 22T320 22T480 22T640 22V320H0Z" /></g></g>
          </svg>
        </div>
      </div>
    </div>
  );
}
