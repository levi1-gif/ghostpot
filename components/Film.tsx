'use client';
import { useRef } from 'react';
import { gsap, ScrollTrigger, ScrollSmoother, useGSAP, MOVE } from '../lib/motion';
import { TRAILER, TRAILER_LOOP } from '../lib/data';
import { Lines } from './Scene';

const LEAN = -3;
type Film = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

// The trailer. A few words on the left, and under them the film playing in a leaning folder, small, silent and over and over.
// Press it and the folder straightens and grows until it fills the screen, then the film plays from the start with sound, like a cinema.
// The small film is only fetched when it comes into view, and the big one only when somebody presses it.
export default function Film() {
  const el = useRef<HTMLElement>(null), small = useRef<HTMLVideoElement>(null), hall = useRef<HTMLDialogElement>(null), big = useRef<Film>(null);
  const calm = () => !matchMedia(MOVE).matches || !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

  useGSAP(() => {
    const q = gsap.utils.selector(el), hold = q('.reel-hold')[0];
    ScrollTrigger.create({ trigger: hold, start: 'top bottom', end: 'bottom top', onToggle: s => { if (s.isActive && !calm() && !hall.current?.open) small.current?.play().catch(() => {}); else small.current?.pause(); } });
    gsap.matchMedia().add(MOVE, () => {
      gsap.fromTo(q('.reel-box'), { scale: 0.78, rotation: -9, y: () => innerHeight * 0.12 }, { scale: 1, rotation: LEAN, y: 0, ease: 'none', scrollTrigger: { trigger: hold, start: 'top bottom', end: 'top 38%', scrub: 0.4, invalidateOnRefresh: true } });
      gsap.from(q('h2 i'), { yPercent: 115, duration: 0.9, stagger: 0.09, ease: 'expo.out', scrollTrigger: { trigger: q('h2')[0], start: 'top 82%' } });
      gsap.from(q('header p'), { y: 30, autoAlpha: 0, duration: 0.8, delay: 0.3, ease: 'power3.out', scrollTrigger: { trigger: q('h2')[0], start: 'top 82%' } });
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
    v.currentTime = 0; v.muted = false; v.play().catch(() => {});
    // a wide film on a tall phone is tiny, so the phone is asked to show it sideways and full. If it says no, it plays right here
    if (innerHeight > innerWidth) {
      if (v.requestFullscreen) v.requestFullscreen().then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape')).catch(() => {});
      else try { v.webkitEnterFullscreen?.(); } catch { /* it plays right here */ }
    }
    if (matchMedia(MOVE).matches) gsap.timeline().fromTo(d.querySelector('.hall-dark'), { opacity: 0 }, { opacity: 1, duration: 0.5, ease: 'power2.out' }, 0).fromTo(v, onSmall(), { x: 0, y: 0, scale: 1, duration: 0.75, ease: 'expo.inOut', clearProps: 'transform' }, 0).fromTo(d.querySelector('.hall-shut'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, 0.6);
  };
  const leave = () => {
    const v = big.current!, d = hall.current!; v.pause();
    if (!matchMedia(MOVE).matches) return d.close();
    gsap.timeline({ onComplete: () => { d.close(); gsap.set(v, { clearProps: 'transform' }); } }).to(d.querySelector('.hall-shut'), { autoAlpha: 0, duration: 0.15 }, 0).to(v, { ...onSmall(), duration: 0.6, ease: 'expo.inOut' }, 0).to(d.querySelector('.hall-dark'), { opacity: 0, duration: 0.45, ease: 'power2.in' }, 0.15);
  };
  const shut = () => { still(false); big.current?.pause(); if (!calm()) small.current?.play().catch(() => {}); };

  return (
    <section ref={el} id="trailer" className="film">
      <Lines v={[68, 90]} />
      <header><h2><span><i>Watch</i></span> <span><i>the</i></span> <span><i>trailer</i></span></h2><p>Twenty ghosts, one pot, and one of them left standing. It shows what a full cup is like.</p></header>
      <div className="reel-hold"><div className="reel-box">
        <video ref={small} src={TRAILER_LOOP || TRAILER} poster="/art/film.webp" preload="none" muted loop playsInline aria-hidden="true" tabIndex={-1} />
        <button type="button" onClick={enter}><span className="cut"><svg viewBox="0 0 12 14" width="12" height="14" aria-hidden="true"><path d="M0 0l12 7-12 7z" /></svg>Play with sound</span></button>
      </div></div>
      <dialog ref={hall} className="hall" aria-label="The GhostPot trailer" onCancel={e => { e.preventDefault(); leave(); }} onClose={shut}>
        <i className="hall-dark" />
        <video ref={big} src={TRAILER} preload="none" playsInline controls onEnded={leave} aria-label="The GhostPot trailer" />
        <button className="hall-shut" type="button" onClick={leave}>Close</button>
      </dialog>
    </section>
  );
}
