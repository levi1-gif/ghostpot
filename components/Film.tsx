'use client';
import { useRef } from 'react';
import { gsap, ScrollTrigger, ScrollSmoother, useGSAP, close, own, ride, room, MOVE } from '../lib/motion';
import { calm, roll } from '../lib/cinema';
import { TRAILER, TRAILER_LOOP } from '../lib/data';
import { Lines } from './Scene';

const LEAN = -3;

// The trailer. A few words on the left, and under them the film playing in a leaning folder, small, silent and over and over.
// Only the folder moves. The section itself just scrolls by, because the painting before it already folds away, and two leaning shapes at once fight each other.
// Press it and the folder straightens and grows until it fills the screen, then the film plays from the start with sound, like a cinema.
// The small film is only fetched when it comes into view, and the big one only when somebody presses it.
export default function Film() {
  const el = useRef<HTMLElement>(null), small = useRef<HTMLVideoElement>(null), hall = useRef<HTMLDialogElement>(null), big = useRef<HTMLVideoElement>(null);

  useGSAP(() => {
    const q = gsap.utils.selector(el), reel = q('.reel-hold')[0];
    ScrollTrigger.create({ trigger: reel, start: 'top bottom', end: 'bottom top', onToggle: s => { if (s.isActive && !calm() && !hall.current?.open) small.current?.play().catch(() => {}); else small.current?.pause(); } });
    gsap.matchMedia().add(MOVE, () => {
      let off = () => {};
      if (own()) { const t = gsap.timeline({ paused: true }).fromTo(q('.reel-box'), { scale: 0.8, rotation: LEAN - 7 }, { scale: 1, rotation: LEAN, ease: 'none', duration: 1 }); off = ride(t, reel, { from: 'entry 0%', to: 'entry 100%' }); }
      else gsap.fromTo(q('.reel-box'), { scale: 0.72, rotation: LEAN - 8, rotationX: -22, rotationY: 14, transformPerspective: room }, { scale: 1, rotation: LEAN, rotationX: 0, rotationY: 0, transformPerspective: room, ease: 'none', scrollTrigger: { trigger: reel, start: 'top bottom', end: 'top 30%', scrub: close(), invalidateOnRefresh: true } });
      gsap.from(q('h2 i'), { yPercent: 115, duration: 0.9, stagger: 0.09, ease: 'expo.out', scrollTrigger: { trigger: q('h2')[0], start: 'top 82%' } });
      gsap.from(q('header p'), { y: 30, autoAlpha: 0, duration: 0.8, delay: 0.3, ease: 'power3.out', scrollTrigger: { trigger: q('h2')[0], start: 'top 82%' } });
      return () => off();
    });
  }, { scope: el });

  // how the big screen has to be shrunk, turned and cut to sit exactly on the folder
  const onSmall = () => {
    const box = small.current!.parentElement!, r = box.getBoundingClientRect(), b = big.current!;
    return { x: r.left + r.width / 2 - innerWidth / 2, y: r.top + r.height / 2 - innerHeight / 2, scale: box.offsetWidth / b.offsetWidth, rotation: matchMedia(MOVE).matches ? LEAN : 0 };
  };
  const still = (on: boolean) => { ScrollSmoother.get()?.paused(on); document.documentElement.style.overflow = on ? 'hidden' : ''; };
  const enter = () => {
    const v = big.current!, d = hall.current!;
    small.current!.pause(); d.showModal(); still(true);
    roll(v);
    if (matchMedia(MOVE).matches) gsap.timeline().fromTo(d.querySelector('.hall-dark'), { opacity: 0 }, { opacity: 1, duration: 0.5, ease: 'power2.out' }, 0).fromTo(v, onSmall(), { x: 0, y: 0, scale: 1, duration: 0.75, ease: 'expo.inOut', clearProps: 'transform' }, 0).fromTo(d.querySelector('.hall-shut'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, 0.6);
  };
  const leave = () => {
    const v = big.current!, d = hall.current!; v.pause();
    if (!matchMedia(MOVE).matches) return d.close();
    gsap.timeline({ onComplete: () => { d.close(); gsap.set(v, { clearProps: 'transform' }); } }).to(d.querySelector('.hall-shut'), { autoAlpha: 0, duration: 0.15 }, 0).to(v, { ...onSmall(), duration: 0.6, ease: 'expo.inOut' }, 0).to(d.querySelector('.hall-dark'), { opacity: 0, duration: 0.45, ease: 'power2.in' }, 0.15);
  };
  const shut = () => { still(false); big.current?.pause(); if (!calm()) small.current?.play().catch(() => {}); };

  return (
    <section ref={el} id="trailer" className="film"><div className="slab">
      <Lines v={[68, 90]} />
      <header><h2><span><i>Watch</i></span> <span><i>the</i></span> <span><i>trailer</i></span></h2><p>Twenty ghosts go in, and one is left standing. It shows what a full cup is like.</p></header>
      <div className="reel-hold"><div className="reel-box">
        <video ref={small} src={TRAILER_LOOP || TRAILER} poster="/art/film.webp" preload="none" muted loop playsInline aria-hidden="true" tabIndex={-1} />
        <button type="button" onClick={enter}><span className="cut"><svg viewBox="0 0 12 14" width="12" height="14" aria-hidden="true"><path d="M0 0l12 7-12 7z" /></svg>Play with sound</span></button>
      </div></div>
      </div>
      <dialog ref={hall} className="hall" aria-label="The GhostCup trailer" onCancel={e => { e.preventDefault(); leave(); }} onClose={shut}>
        <i className="hall-dark" />
        <video ref={big} src={TRAILER} preload="none" playsInline controls onEnded={leave} aria-label="The GhostCup trailer" />
        <button className="hall-shut" type="button" onClick={leave}>Close</button>
      </dialog>
    </section>
  );
}
