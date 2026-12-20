'use client';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollSmoother } from 'gsap/ScrollSmoother';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP, ScrollTrigger, ScrollSmoother);
ScrollTrigger.config({ ignoreMobileResize: true });   // the address bar sliding away must not make the scenes jump

export const MOVE = '(prefers-reduced-motion: no-preference)';
export const WIDE = '(prefers-reduced-motion: no-preference) and (min-width: 600px), (prefers-reduced-motion: no-preference) and (max-height: 500px) and (min-width: 480px)';
export const TURNED = '(hover: none) and (orientation: portrait)';
// phones and tablets get the same held scenes as a computer
export const PIN = MOVE;
// tall and narrow screens stack things, everything else sits side by side
export const SMALL = `${MOVE} and (max-width: 599px) and (min-height: 501px), ${MOVE} and (max-width: 479px)`;

// Where a section's painting begins. The plain colour above it is only there to be scrolled through, so links skip it.
export const land = (id: string) => {
  const el = document.querySelector<HTMLElement>(id), s = ScrollSmoother.get();
  return el ? (s ? s.offset(el, 'top top') : el.getBoundingClientRect().top + scrollY) + parseFloat(getComputedStyle(el).paddingTop) : 0;
};

export const top = () => { const s = ScrollSmoother.get(); if (s) s.scrollTo(0, true); else scrollTo({ top: 0, behavior: matchMedia(MOVE).matches ? 'smooth' : 'auto' }); };

// How a card looks when it is a whole screen away from the middle. Between there and the middle it is simply part of the way.
// On an upright screen it stays bigger and straighter, because there it is tall and narrow, and on a phone nearly as wide as the screen, so the screen is never left half empty.
export const card = () => (innerHeight <= innerWidth ? { small: 0.7, lean: 8 } : innerWidth < 600 ? { small: 0.87, lean: 5 } : { small: 0.8, lean: 6 });

// How far your eye stands from a card. It must be the same at both ends of a movement, or the card bends on the way.
export const room = () => innerHeight * 1.36;

// A painting is a card in real space, hinged at the gap to the next one: the edge at the gap is close to you, the far edge falls back.
// lean is how far it turns: below zero for a card coming up from below, above zero for one leaving at the top. It tips and swings with it.
// Nothing is ever cut to shape, because recutting a picture this big on every frame is what made scrolling stutter. The painting is only
// moved and turned, and a few small pieces in the colour behind it (Cuts in components/Scene.tsx) sit on its edges and slide away as it opens.
// shut plays it the other way: the open painting folds up.
export function unfold(el: Element, { small = 0.7, lean = -8, ease = 'none', shut = false } = {}) {
  const t: gsap.core.Timeline = gsap.timeline({ onUpdate: () => { const p = t.progress(); el.classList.toggle('folding', p > 0 && p < 1); } }), cuts = el.querySelector<HTMLElement>(':scope > .cuts');
  // a section taller than the screen turns around the middle of the part you see last, not around its own middle
  const turn = () => (shut && (el as HTMLElement).offsetHeight > innerHeight * 1.1 ? `50% ${(el as HTMLElement).offsetHeight - innerHeight / 2}px` : '50% 50%');
  const far = { scale: small, rotation: lean, rotationX: lean * 1.9, rotationY: lean * -1.4, transformPerspective: room, transformOrigin: turn }, flat = { scale: 1, rotation: 0, rotationX: 0, rotationY: 0, transformPerspective: room, transformOrigin: turn };
  t.fromTo(el, shut ? flat : far, { ...(shut ? far : flat), duration: 1, ease, immediateRender: !shut }, 0);
  if (cuts) {
    const [dark, ...rest] = cuts.children, pale = rest.pop()!, away = [{ yPercent: -230 }, { yPercent: 230 }, { xPercent: -330 }, { xPercent: 130, yPercent: 130 }], home = { xPercent: 0, yPercent: 0 };
    // a card that never arrived as one (the first screen) starts with its pieces out of sight
    if (shut && cuts.style.visibility !== 'visible') rest.forEach((p, i) => gsap.set(p, away[i]));
    gsap.set(cuts, { visibility: 'visible' });
    rest.forEach((p, i) => t.fromTo(p, shut ? away[i] : home, { ...(shut ? home : away[i]), duration: 0.2, ease: shut ? 'power2.out' : 'power2.in', immediateRender: !shut }, shut ? 0 : 0.8));
    // it comes up out of the dark, and goes pale as it leaves. Two shades, because one shared by both stayed dark when you scrolled back up
    if (shut) t.fromTo(pale, { opacity: 0 }, { opacity: 0.4, duration: 0.6, ease: 'none', immediateRender: false }, 0.15); else t.fromTo(dark, { opacity: 0.8 }, { opacity: 0, duration: 0.55, ease: 'none' }, 0.12);
  }
  return t;
}

// A phone or a tablet: the browser moves the page by itself, on a thread of its own
export const touch = () => matchMedia('(hover: none)').matches;
// How closely a picture follows the scrolling. On a computer the page itself already glides (components/Smooth.tsx), and a second delay on top
// of that made everything trail behind your hand. On a phone a scene that is held still glides a little after the finger.
export const lag = () => (ScrollSmoother.get() ? true : 0.25);
// The same for what moves along with the page. It has to stay with the finger exactly, or it swims.
export const close = () => (ScrollSmoother.get() || touch() ? true : 0.25);

// Keeps a scene on the screen while you scroll on for this many screens. On a computer the script does it. Where the browser moves the page itself a
// script always comes a moment late, and the scene jumps, so there the browser holds it too: position: sticky in a part that is that much taller
// (.lasts in the styles). The stage has to be the first thing in its parent, with nothing above it.
// The story in such a scene is worked out once, and again when the phone is turned (TURNED), not every time the page is measured: without a pin GSAP then
// forgets how the later steps begin, and their words stand there too early.
export function hold(stage: HTMLElement, far: number): { trigger: HTMLElement; start: string; end: string | (() => string); pin?: boolean; invalidateOnRefresh: boolean } {
  if (ScrollSmoother.get()) return { trigger: stage, start: 'top top', end: `+=${far * 100}%`, pin: true, invalidateOnRefresh: true };
  const part = stage.parentElement!; part.classList.add('lasts'); part.style.setProperty('--far', String(far));
  return { trigger: part, start: 'top top', end: () => '+=' + (part.offsetHeight - stage.offsetHeight), invalidateOnRefresh: false };
}

// A painting comes up as a card while the last one is still leaving as one (leave, below), so the two are always seen together on one plain
// colour. hold is the part that gets pinned, box is the card. The words come in on the way.
export function arrive(box: HTMLElement, hold: HTMLElement = box, words: gsap.TweenTarget = null) {
  const { small, lean } = card();
  gsap.timeline({ scrollTrigger: { trigger: hold, start: 'top bottom', end: 'top top', scrub: close(), invalidateOnRefresh: true } }).add(unfold(box, { small, lean: -lean }));
  if (words) gsap.from(words, { autoAlpha: 0, duration: 0.45, ease: 'power2.out', scrollTrigger: { trigger: hold, start: 'top 45%', toggleActions: 'play none none reverse' } });
}
// The painting you were in folds up into a card again and floats off. While it still fills the screen the colour behind it has already
// become the next section's (.turned in the styles), so there is never a seam. Its words go first (data-fade), and the shade behind them.
export function leave(box: HTMLElement) {
  const part = box.closest<HTMLElement>('section')!, { small, lean } = card();
  const start = () => {
    const held = part.matches('.lasts') ? part : part.querySelector<HTMLElement>('.lasts');
    if (held) return held.getBoundingClientRect().top + scrollY + held.offsetHeight - (held.firstElementChild as HTMLElement).offsetHeight;
    return ScrollTrigger.getAll().find(t => t.pin && part.contains(t.pin))?.end ?? 'bottom bottom';
  };
  const t = gsap.timeline({ scrollTrigger: { trigger: part, start, end: () => '+=' + innerHeight, scrub: close(), invalidateOnRefresh: true, onEnter: () => part.classList.add('turned'), onLeaveBack: () => part.classList.remove('turned') } });
  t.add(unfold(box, { small, lean, shut: true }), 0);
  // told to each of them, not to the painting: from there it reached hundreds of things, and every one was worked out again on every frame
  t.fromTo(box.querySelectorAll('[data-fade]:not(.say), .say > *, .world'), { '--gone': 0 }, { '--gone': 1, duration: 0.22, ease: 'none', immediateRender: false }, 0);
}
export { gsap, ScrollTrigger, ScrollSmoother, useGSAP };

// The opening waits for this, so it starts as the loader clears.
let release = () => {};
export const opened = new Promise<void>(r => { release = r; });
export const openUp = () => release();

// How many times the visitor has moved between pages. The loader only runs on the first arrival.
export const trip = { count: 0 };
export const travel = (href: string) => dispatchEvent(new CustomEvent('gp-travel', { detail: href }));
