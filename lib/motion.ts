'use client';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollSmoother } from 'gsap/ScrollSmoother';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP, ScrollTrigger, ScrollSmoother);
ScrollTrigger.config({ ignoreMobileResize: true });   // the address bar sliding away must not make the scenes jump

export const MOVE = '(prefers-reduced-motion: no-preference)';
export const WIDE = '(prefers-reduced-motion: no-preference) and (min-width: 900px), (prefers-reduced-motion: no-preference) and (max-height: 500px) and (min-width: 480px)';
// phones and tablets get the same held scenes as a computer
export const PIN = MOVE;
// tall and narrow screens stack things, everything else sits side by side
export const SMALL = `${MOVE} and (max-width: 899px) and (min-height: 501px), ${MOVE} and (max-width: 479px)`;

// Where a section's painting begins. The plain colour above it is only there to be scrolled through, so links skip it.
export const land = (id: string) => {
  const el = document.querySelector<HTMLElement>(id), s = ScrollSmoother.get();
  return el ? (s ? s.offset(el, 'top top') : el.getBoundingClientRect().top + scrollY) + parseFloat(getComputedStyle(el).paddingTop) : 0;
};

export const top = () => { const s = ScrollSmoother.get(); if (s) s.scrollTo(0, true); else scrollTo({ top: 0, behavior: matchMedia(MOVE).matches ? 'smooth' : 'auto' }); };

// A painting opens from a small leaning folder until it fills the screen. Nothing is ever cut to shape, because recutting a
// picture this big on every frame is what made scrolling stutter. The painting is only moved, turned and scaled, and three small
// pieces in the colour behind it (Cuts in components/Scene.tsx) sit on its corners and slide away as it opens.
// shut plays it the other way: the open painting folds up.
export function unfold(el: Element, { small = 0.6, lean = -4, ease = 'power1.inOut', shut = false } = {}) {
  const t = gsap.timeline(), cuts = el.querySelector(':scope > .cuts');
  const go = (what: Element, folded: gsap.TweenVars, open: gsap.TweenVars, how: gsap.TweenVars) => t.fromTo(what, shut ? open : folded, { ...(shut ? folded : open), ...how }, shut ? 0 : 1 - (how.duration as number));
  go(el, { scale: small, rotation: lean }, { scale: 1, rotation: 0 }, { duration: 1, ease });
  if (cuts) {
    gsap.set(cuts, { visibility: 'visible' });
    const [step, corner, side] = cuts.children, how = { duration: 0.5, ease: shut ? 'power1.out' : 'power1.in' };
    go(step, { yPercent: 0 }, { yPercent: -110 }, how); go(corner, { xPercent: 0, yPercent: 0 }, { xPercent: 110, yPercent: 110 }, how); go(side, { xPercent: 0 }, { xPercent: -110 }, how);
  }
  return t;
}

// A painting arrives on plain colour as a folder, and has opened by the time it reaches the top.
// hold is the part that gets pinned, box is the part that opens. The words wait until it is open.
export function arrive(box: HTMLElement, hold: HTMLElement = box, words: gsap.TweenTarget = null) {
  gsap.timeline({ scrollTrigger: { trigger: hold, start: 'top 88%', end: 'top 4%', scrub: 0.4 } }).add(unfold(box)).fromTo(box, { y: () => innerHeight * 0.1 }, { y: 0, duration: 1, ease: 'none' }, 0);
  if (words) gsap.from(words, { autoAlpha: 0, duration: 0.45, ease: 'power2.out', scrollTrigger: { trigger: hold, start: 'top 24%', toggleActions: 'play none none reverse' } });
}
export { gsap, ScrollTrigger, ScrollSmoother, useGSAP };

// The opening waits for this, so it starts as the loader clears.
let release = () => {};
export const opened = new Promise<void>(r => { release = r; });
export const openUp = () => release();

// How many times the visitor has moved between pages. The loader only runs on the first arrival.
export const trip = { count: 0 };
export const travel = (href: string) => dispatchEvent(new CustomEvent('gp-travel', { detail: href }));
