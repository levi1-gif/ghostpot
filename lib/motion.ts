'use client';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollSmoother } from 'gsap/ScrollSmoother';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP, ScrollTrigger, ScrollSmoother);
ScrollTrigger.config({ ignoreMobileResize: true });   // the address bar sliding away must not make the scenes jump

export const MOVE = '(prefers-reduced-motion: no-preference)';
export const WIDE = '(prefers-reduced-motion: no-preference) and (min-width: 900px), (prefers-reduced-motion: no-preference) and (max-height: 500px)';
// phones and tablets get the same held scenes as a computer
export const PIN = MOVE;
// tall and narrow screens stack things, everything else sits side by side
export const SMALL = `${MOVE} and (max-width: 899px) and (min-height: 501px)`;

// Where a section's painting begins. The plain colour above it is only there to be scrolled through, so links skip it.
export const land = (id: string) => {
  const el = document.querySelector<HTMLElement>(id), s = ScrollSmoother.get();
  return el ? (s ? s.offset(el, 'top top') : el.getBoundingClientRect().top + scrollY) + parseFloat(getComputedStyle(el).paddingTop) : 0;
};

export function go(id: string) {
  const smoother = ScrollSmoother.get(), held = ScrollTrigger.getById(id.slice(1));
  // a section whose content slides in while you scroll: go to where it has arrived, and see it happen on the way
  if (held) { const y = held.start + (held.end - held.start) * 0.9; if (smoother) smoother.scrollTo(y, true); else scrollTo({ top: y, behavior: 'smooth' }); return; }
  if (smoother) smoother.scrollTo(land(id), true);
  else scrollTo({ top: land(id), behavior: matchMedia(MOVE).matches ? 'smooth' : 'auto' });
}

type P = [number, number];
type Box = { x: number; y: number; w: number; h: number };

// The GhostPot card: a folder shape with a stepped top, a cut corner and rounded turns.
// t 0 is a plain rectangle, t 1 is the full shape. lean tips it in perspective.
export function folder(b: Box, t: number, lean = 0) {
  const n = Math.min(b.w, b.h) * 0.09 * t, r = Math.min(b.w, b.h) * 0.045 * t;
  const pts: P[] = [[0, 0], [b.w * 0.56, 0], [b.w * 0.56 + n, n], [b.w, n], [b.w, b.h - n * 1.5], [b.w - n * 1.5, b.h], [n * 0.6, b.h], [n * 0.6, b.h * 0.7], [0, b.h * 0.7 - n * 0.6]];
  const tip = ([x, y]: P): P => [b.x + x + lean * b.w * 0.07 * (y / (b.h || 1) - 0.5), b.y + y + lean * b.h * 0.1 * (x / (b.w || 1) - 0.5)];
  return rounded(pts.map(tip), r);
}

// A leaning four-sided window. t 0 is fully tipped, t 1 is a plain rectangle.
export function tipped(b: Box, t: number) {
  const k = 1 - t, q: P[] = [[b.x + b.w * 0.04 * k, b.y], [b.x + b.w * (1 - 0.1 * k), b.y + b.h * 0.12 * k], [b.x + b.w, b.y + b.h * (1 - 0.05 * k)], [b.x + b.w * 0.02 * k, b.y + b.h]];
  return rounded(q, 14 * k);
}

function rounded(p: P[], r: number) {
  let d = '';
  p.forEach((c, i) => {
    const a = p[(i + p.length - 1) % p.length], z = p[(i + 1) % p.length];
    const to = (o: P): P => { const l = Math.hypot(o[0] - c[0], o[1] - c[1]) || 1, m = Math.min(r, l / 2); return [c[0] + ((o[0] - c[0]) / l) * m, c[1] + ((o[1] - c[1]) / l) * m]; };
    const s = to(a), e = to(z);
    d += `${i ? 'L' : 'M'}${s[0].toFixed(1)} ${s[1].toFixed(1)}Q${c[0].toFixed(1)} ${c[1].toFixed(1)} ${e[0].toFixed(1)} ${e[1].toFixed(1)}`;
  });
  return `path("${d}Z")`;
}

export const mix = (a: Box, b: Box, t: number): Box => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, w: a.w + (b.w - a.w) * t, h: a.h + (b.h - a.h) * t });

// A painting arrives on plain colour as a small leaning card, and opens until it fills the screen just as it reaches the top.
// hold is the part that gets pinned, box is the part that gets cut to shape. The words wait until the card is open, so they are never cut in half.
export function arrive(box: HTMLElement, hold: HTMLElement = box, words: gsap.TweenTarget = null) {
  const p = { t: 0 }, draw = () => {
    const w = box.clientWidth, h = box.clientHeight, k = 1 - p.t;
    box.style.clipPath = k < 0.001 ? 'none' : folder(mix({ x: 0, y: 0, w, h }, { x: w * 0.14, y: h * 0.12, w: w * 0.72, h: h * 0.7 }, k), k, k * 0.6);
  };
  draw();
  gsap.to(p, { t: 1, ease: 'power1.inOut', onUpdate: draw, scrollTrigger: { trigger: hold, start: 'top 85%', end: 'top 8%', scrub: 0.4, onRefresh: draw } });
  if (words) gsap.from(words, { autoAlpha: 0, duration: 0.45, ease: 'power2.out', scrollTrigger: { trigger: hold, start: 'top 24%', toggleActions: 'play none none reverse' } });
  return () => { box.style.clipPath = ''; };
}
export { gsap, ScrollTrigger, ScrollSmoother, useGSAP };

// The opening waits for this, so it starts as the loader clears.
let release = () => {};
export const opened = new Promise<void>(r => { release = r; });
export const openUp = () => release();

// How many times the visitor has moved between pages. The loader only runs on the first arrival.
export const trip = { count: 0 };
export const travel = (href: string) => dispatchEvent(new CustomEvent('gp-travel', { detail: href }));
