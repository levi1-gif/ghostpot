'use client';
import { useRef, useState } from 'react';
import { gsap, useGSAP, folder, MOVE } from '../lib/motion';
import { wide } from '../lib/art';
import { ARENAS, GAMES } from '../lib/data';
import { ownLook } from '../lib/look';
import { pick } from '../lib/me';
import Portrait from './Portrait';

// How a painting travels: at t 0 it fills the screen, at t 1 it is a small, tilted folder.
const fold = (el: HTMLElement, t: number) => {
  const w = el.offsetWidth, h = el.offsetHeight;
  el.style.clipPath = t > 0.002 ? folder({ x: 0, y: 0, w, h }, t) : 'none';
  gsap.set(el, { scale: 1 - 0.42 * t, rotation: -5 * t });
};

// Plain colour and a few words first. As you scroll, a painting rises as a tilted folder and grows until it fills the screen.
// Then one list of names: choose another, and its world takes the place of this one.
export default function Games() {
  const el = useRef<HTMLElement>(null), last = useRef(0), [on, setOn] = useState(0), [here, setHere] = useState(true);
  useGSAP(() => {
    gsap.matchMedia().add(MOVE, () => {
      const all = el.current!.querySelector<HTMLElement>('.worlds')!, p = { t: 1 }, t = gsap.timeline({
        defaults: { ease: 'none' }, onUpdate: () => setHere(t.progress() > 0.66),
        scrollTrigger: { id: 'games', trigger: '.yard', start: 'top top', end: '+=160%', pin: true, scrub: 0.5, onRefresh: () => fold(all, p.t) }
      });
      el.current!.classList.add('pinned'); setHere(false);
      gsap.from('.intro h2 i', { yPercent: 115, duration: 0.9, stagger: 0.09, ease: 'expo.out', scrollTrigger: { trigger: el.current, start: 'top 45%' } });
      gsap.from('.intro p', { y: 30, autoAlpha: 0, duration: 0.8, delay: 0.3, ease: 'power3.out', scrollTrigger: { trigger: el.current, start: 'top 45%' } });
      fold(all, 1);
      t.fromTo(all, { y: () => innerHeight * 0.74 }, { y: 0, duration: 0.5, ease: 'power1.out' }, 0.08).to('.intro', { y: () => -innerHeight * 0.5, autoAlpha: 0, duration: 0.42 }, 0.08)
        .to(p, { t: 0, duration: 0.36, ease: 'power2.inOut', onUpdate: () => fold(all, p.t) }, 0.36).to({}, { duration: 0.4 });
      return () => { el.current?.classList.remove('pinned'); setHere(true); all.style.clipPath = ''; };
    });
  }, { scope: el });
  // choosing a world: this one folds up and flies off, the next one comes up behind it and opens
  useGSAP(() => {
    const from = last.current; last.current = on;
    if (from === on || !matchMedia(MOVE).matches) return;
    const [a, b] = [from, on].map(i => el.current!.querySelectorAll<HTMLElement>('.world')[i]), u = { t: 0 }, v = { t: 1 }, h = innerHeight;
    b.querySelectorAll('img').forEach(i => i.decode().catch(() => {}));   // ready before it comes into sight
    gsap.set([a, b], { visibility: 'visible' }); gsap.set(b, { y: h * 1.1 }); fold(b, 1);
    const t = gsap.timeline({ onInterrupt: end, onComplete: end });
    t.to(u, { t: 1, duration: 0.5, ease: 'power2.inOut', onUpdate: () => fold(a, u.t) }, 0).to(a, { y: -h * 1.1, duration: 0.6, ease: 'power2.in' }, 0.16)
      .to(b, { y: 0, duration: 0.75, ease: 'power3.out' }, 0.42).to(v, { t: 0, duration: 0.6, ease: 'power2.inOut', onUpdate: () => fold(b, v.t) }, 0.74)
      .from(b.querySelector('.champ'), { xPercent: 26, duration: 1, ease: 'power3.out' }, 0.62);
    function end() { gsap.set([a, b], { clearProps: 'all' }); }
    return end;
  }, { dependencies: [on], scope: el, revertOnUpdate: true });

  const game = GAMES[on];
  return (
    <section ref={el} id="games" className="games" style={{ ['--now' as string]: ARENAS[on].ground }}>
      <div className="yard"><div data-deep>
        <header className="intro"><h2><span><i>Pick</i></span> <span><i>your</i></span> <span><i>game</i></span></h2><p>You play on your own phone or console, the way you already do. GhostPot runs the cup.</p></header>
        <div className="worlds">
          {ARENAS.map((a, i) => (
            <div key={i} className={i === on ? 'world on' : 'world'} aria-hidden="true" style={{ ['--at' as string]: a.at }}>
              <div className={a.flip ? 'scape flip' : 'scape'}>{a.layers.map(l => <img key={l} className={l || 'bg'} {...wide(a.art + (l && '-' + l))} width={1344} height={756} alt="" loading="lazy" decoding="async" />)}</div>
              <div className="champ"><Portrait look={ownLook(a.who)} mood="angry" big /></div>
            </div>
          ))}
        </div>
        <div className={here ? 'choose here' : 'choose'}>
          <p className="ask">Pick your game</p>
          <ul>{GAMES.map((g, i) => <li key={g.name}><button type="button" aria-pressed={i === on} onClick={() => setOn(i)}>{g.name}</button></li>)}</ul>
          <a className="cut big" href="/play" onClick={() => pick.set({ game: on, day: 0 })}>Play {game.name}</a>
          <p className="rule" aria-live="polite">{game.rule}</p>
        </div>
      </div></div>
    </section>
  );
}
