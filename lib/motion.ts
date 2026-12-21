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
// a phone, upright or on its side
export const PHONE = `${MOVE} and (max-width: 599px) and (min-height: 501px), ${MOVE} and (max-width: 479px), ${MOVE} and (hover: none) and (max-height: 500px)`;
// A phone gets the same scenes as a computer in a lighter form (ride, below, and app/phone.css).
export const own = () => matchMedia(PHONE).matches && 'animate' in Element.prototype;
// Every browser on an iPhone is Safari inside, and until Safari 26.4 it worked out animations that hang on the scrolling on the page's own thread, a moment
// after the one that moves the page: the pictures shook while the thumb moved them. So on an iPhone the small script tells them too, and lets them glide (hang).
export const apple = () => /iP(hone|od|ad)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
// Can it hang them on the scrolling by itself? Newer ones can. On an older one (an iPhone X, say) a small script moves them along, see hang.
export const native = () => !apple() && 'ViewTimeline' in window && CSS.supports('animation-timeline', 'view()');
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
export const card = () => (own() ? { small: 0.9, lean: 3 } : innerHeight <= innerWidth ? { small: 0.7, lean: 8 } : innerWidth < 600 ? { small: 0.87, lean: 5 } : { small: 0.8, lean: 6 });

// How far your eye stands from a card. It must be the same at both ends of a movement, or the card bends on the way.
export const room = () => innerHeight * 1.36;

// A painting is a card in real space, hinged at the gap to the next one: the edge at the gap is close to you, the far edge falls back.
// lean is how far it turns: below zero for a card coming up from below, above zero for one leaving at the top. It tips and swings with it.
// Nothing is ever cut to shape, because recutting a picture this big on every frame is what made scrolling stutter. The painting is only
// moved and turned, and a few small pieces in the colour behind it (Cuts in components/Scene.tsx) sit on its edges and slide away as it opens.
// shut plays it the other way: the open painting folds up.
export function unfold(el: Element, { small = 0.7, lean = -8, ease = 'none', shut = false } = {}) {
  const mine = own(), t: gsap.core.Timeline = gsap.timeline(mine ? {} : { onUpdate: () => { const p = t.progress(); el.classList.toggle('folding', p > 0 && p < 1); } }), cuts = el.querySelector<HTMLElement>(':scope > .cuts');
  // a section taller than the screen turns around the middle of the part you see last, not around its own middle
  const turn = () => (shut && (el as HTMLElement).offsetHeight > innerHeight * 1.1 ? `50% ${(el as HTMLElement).offsetHeight - innerHeight / 2}px` : '50% 50%');
  const far = { scale: small, rotation: lean, rotationX: lean * 1.9, rotationY: lean * -1.4, transformPerspective: room, transformOrigin: turn }, flat = { scale: 1, rotation: 0, rotationX: 0, rotationY: 0, transformPerspective: room, transformOrigin: turn };
  t.fromTo(el, shut ? flat : far, { ...(shut ? far : flat), duration: 1, ease, immediateRender: !shut }, 0);
  // on a phone the four corners shrink into the edges, with no shades over the painting (app/phone.css does the same for the cards it folds)
  if (cuts && mine) {
    const away = [{ yPercent: -50, scaleY: 0 }, { yPercent: 50, scaleY: 0 }, { xPercent: -50, scaleX: 0 }, { xPercent: 50, yPercent: 50, scale: 0 }], home = { xPercent: 0, yPercent: 0, scaleX: 1, scaleY: 1 };
    gsap.set(cuts, { visibility: 'visible' });
    cuts.querySelectorAll(':scope > i').forEach((p, i) => t.fromTo(p, shut ? away[i] : home, { ...(shut ? home : away[i]), duration: 0.36, ease, immediateRender: !shut }, shut ? 0 : 0.64));
  }
  else if (cuts) {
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
// thumb is how many screens it lasts on a phone: there every swipe has to take you somewhere.
export function hold(stage: HTMLElement, far: number, thumb = far): { trigger: HTMLElement; start: string; end: string | (() => string); pin?: boolean; invalidateOnRefresh: boolean } {
  if (ScrollSmoother.get()) return { trigger: stage, start: 'top top', end: `+=${far * 100}%`, pin: true, invalidateOnRefresh: true };
  const part = stage.parentElement!; part.classList.add('lasts'); part.style.setProperty('--far', String(matchMedia(PHONE).matches ? thumb : far));
  return { trigger: part, start: 'top top', end: () => '+=' + (part.offsetHeight - stage.offsetHeight), invalidateOnRefresh: false };
}

// Hangs an animation on the way a part of the page takes past the screen. entry is while it comes in, contain while it fills the screen, exit while it goes out.
// A newer phone does it all by itself. On an older one the places are measured when a size changes, and the script only tells each animation how far it is. Nothing is measured while you scroll.
// Even a newer phone looks at every animation on every frame, so the ones in a part that is far off the screen are put away until it comes near (NEAR screens).
type Hung = { part: Element; start: () => void; stop: () => void; a?: Animation; ends: [string, string]; from: number; far: number; at: number };
const NEAR = 1.6, hung = new Map<Element, Set<Hung>>(), awake = new Set<Hung>();
const ways = new WeakMap<Element, AnimationTimeline>();   // one for each part of the page, shared by all that moves in it: the phone works every one of them out on every frame
let frame = 0, watch: IntersectionObserver | undefined, eyes: ResizeObserver | undefined, glides: boolean | undefined, shown = -1, then = 0, probe: HTMLElement | undefined;
// An iPhone tells the script where the page is in uneven steps, and told straight the pictures stepped back and forth with them. There they follow a place
// that glides after the real one (GLIDE is how many seconds it takes to come most of the way), and after a long jump, a link say, it starts again from there.
const GLIDE = 0.12;
const tellAll = (now = performance.now()) => {
  frame = 0; const want = scrollY, dt = Math.min(0.034, Math.max(0, now - then) / 1000); then = now;
  if (!(glides ??= apple()) || shown < 0 || Math.abs(want - shown) > innerHeight * 3) shown = want;
  else { shown += (want - shown) * (1 - Math.exp(-dt / GLIDE)); if (Math.abs(want - shown) < 0.5) shown = want; }
  const y = shown;
  awake.forEach(h => { const at = Math.max(-0.01, Math.min(1.01, (y - h.from) / h.far)); if (at !== h.at) { h.at = at; h.a!.currentTime = at * 1000; } });
  if (shown !== want) frame = requestAnimationFrame(tellAll);
};
const soon = () => { frame ||= requestAnimationFrame(tellAll); };
// The height of a held scene (--screen). The address bar slides away and back as you scroll, and the scenes must not jump when it does.
const steady = () => {
  if (!probe) { probe = document.createElement('i'); probe.setAttribute('aria-hidden', 'true'); probe.style.cssText = 'position: fixed; top: 0; left: 0; width: 0; height: var(--screen); visibility: hidden; pointer-events: none'; document.body.append(probe); }
  return probe.offsetHeight || innerHeight;
};
const size = () => {
  const tall = steady(), known = new Map<Element, (end: string) => number>();
  awake.forEach(h => {
    let spot = known.get(h.part);
    if (!spot) {
      const r = h.part.getBoundingClientRect(), top = r.top + scrollY, low = top + r.height, a = Math.min(top, low - tall), b = Math.max(top, low - tall), ways: Record<string, [number, number]> = { entry: [top - tall, a], contain: [a, b], exit: [b, low] };
      known.set(h.part, spot = end => { const [way, at] = end.split(' '), [f, t] = ways[way]; return f + (t - f) * parseFloat(at) / 100; });
    }
    h.from = spot(h.ends[0]); h.far = Math.max(1, spot(h.ends[1]) - h.from); h.at = -2;
  });
  cancelAnimationFrame(frame); tellAll();
};
const nearby = (e: Element) => { const r = e.getBoundingClientRect(); return r.top < innerHeight * (1 + NEAR) && r.bottom > -innerHeight * NEAR; };
export function hang(e: Element, keys: Keyframe[], part: Element, from: string, to: string, fill: FillMode = 'both') {
  const self = native(); let line = ways.get(part);
  if (self && !line) ways.set(part, line = new (window as unknown as { ViewTimeline: new (o: object) => AnimationTimeline }).ViewTimeline({ subject: part, axis: 'block' }));
  const h: Hung = {
    part, ends: [from, to], from: 0, far: 1, at: -2,
    start: () => {
      if (h.a) return;
      if (self) { h.a = e.animate(keys, { timeline: line, rangeStart: from, rangeEnd: to, fill } as KeyframeAnimationOptions); return; }
      h.a = e.animate(keys, { duration: 1000, fill }); h.a.pause(); h.a.currentTime = -10; e.classList.add('hung'); awake.add(h);
    },
    stop: () => { h.a?.cancel(); h.a = undefined; if (awake.delete(h)) e.classList.remove('hung'); }
  };
  if (!watch) {
    watch = new IntersectionObserver(list => { for (const l of list) hung.get(l.target)?.forEach(x => (l.isIntersecting ? x.start() : x.stop())); if (!self) size(); }, { rootMargin: `${NEAR * 100}% 0px` });
    if (!self) { addEventListener('scroll', soon, { passive: true }); addEventListener('resize', size); (eyes = new ResizeObserver(size)).observe(document.body); }
  }
  if (!hung.has(part)) { hung.set(part, new Set()); watch.observe(part); }
  hung.get(part)!.add(h); if (nearby(part)) h.start();
  if (!self) { cancelAnimationFrame(frame); frame = requestAnimationFrame(size); }
  return () => {
    const all = hung.get(part); h.stop(); all?.delete(h);
    if (all && !all.size) { hung.delete(part); watch?.unobserve(part); }
    if (!hung.size) { watch?.disconnect(); watch = undefined; eyes?.disconnect(); removeEventListener('scroll', soon); removeEventListener('resize', size); cancelAnimationFrame(frame); frame = 0; }
  };
}
// The folding of the cards on an older phone: the same movements, with the same numbers, as card-comes, card-goes and the cuts in app/phone.css.
export function folds() {
  const off: (() => void)[] = [], eye = `perspective(${Math.round(room())}px)`, flat = `${eye} rotate(0deg) rotateY(0deg) rotateX(0deg) scale(1)`, far = (s: number) => `${eye} rotate(${s * 3}deg) rotateY(${s * -4.2}deg) rotateX(${s * 5.7}deg) scale(.9)`;
  const shut = ['translateY(-50%) scaleY(0)', 'translateY(-50%) scaleY(0)', 'translateX(-50%) scaleX(0)', 'translate(50%, 50%) scale(0)'], open = ['translateY(0%) scaleY(1)', 'translateY(0%) scaleY(1)', 'translateX(0%) scaleX(1)', 'translate(0%, 0%) scale(1)'];
  const fold = (pick: string, around: string, comes: boolean, goes: boolean) => document.querySelectorAll(pick).forEach(card => {
    const part = card.closest(around)!, cuts = card.querySelectorAll(':scope > .cuts > i');
    if (comes) { off.push(hang(card, [{ transform: far(-1) }, { transform: flat }], part, 'entry 0%', 'entry 100%', 'none')); cuts.forEach((c, i) => off.push(hang(c, [{ transform: open[i] }, { transform: shut[i] }], part, 'entry 64%', 'entry 100%'))); }
    if (goes) { off.push(hang(card, [{ transform: flat }, { transform: far(1) }], part, 'exit 0%', 'exit 100%', 'none')); cuts.forEach((c, i) => off.push(hang(c, [{ transform: shut[i] }, { transform: open[i] }], part, 'exit 0%', 'exit 36%', comes ? 'forwards' : 'both'))); }
  });
  fold('.easy .track [data-deep]', '.track', true, true); fold('.easy .opening', '.hero', false, true); fold('.easy .yard > [data-deep]', '.games', false, true); fold('.easy .town', '.stay', true, false);
  return () => off.forEach(f => f());
}

// A story told by scrolling, given to the phone itself. On a computer the script moves everything on every frame. On a phone that always comes a moment after the thumb,
// and it makes the page drag. So there the whole story is played through once, quickly and unseen, every part's places are written down, and the browser gets them as
// animations that hang on the scrolling. It runs those on the same thread that moves the page, so they can never be late. It can only do that with moving, turning, growing
// and fading: a story for a phone may use nothing else (no left, no colours, no variables). A part that has to be out of sight waits three screens to the side.
// part is the tall piece of page the story lasts for. more is for what a tween moves in its own way (the row of fighters).
const SPOTS = ['x', 'y', 'xPercent', 'yPercent', 'rotation', 'rotationX', 'rotationY', 'scaleX', 'scaleY', 'transformPerspective'] as const;
export function ride(t: gsap.core.Timeline, part: Element, { from = 'contain 0%', to = 'contain 100%', more = [] as Element[] } = {}) {
  const all = [...new Set([...t.getChildren(true, true, false).flatMap(c => (c as gsap.core.Tween).targets() as unknown[]), ...more])].filter((e): e is HTMLElement => e instanceof HTMLElement && e.getClientRects().length > 0);
  const n = Math.round(gsap.utils.clamp(16, 190, t.duration() * 42)), read = all.map(e => gsap.getProperty(e) as unknown as (p: string) => number), rows: number[][][] = all.map(() => []);
  for (let k = 0; k <= n; k++) { t.time((t.duration() * k) / n, !more.length); read.forEach((r, i) => rows[i].push([...SPOTS.map(s => r(s)), all[i].style.visibility === 'hidden' ? 0 : +r('opacity'), +all[i].style.zIndex || 0])); }
  t.pause(0, !more.length);
  const far = innerWidth * 1.2, runs: (() => void)[] = [];
  const same = (a: number[], b: number[], i: number, j: number) => { for (let k = i; k < j; k++) if (Math.abs(a[k] - b[k]) > 1e-4) return false; return true; };
  // A part that stands still for a while (REST of the story) gets one animation for each time it moves, so it only costs something while it does
  const [way, a] = from.split(' '), b = to.split(' ')[1], spot = (k: number) => `${way} ${(parseFloat(a) + (parseFloat(b) - parseFloat(a)) * k / n).toFixed(3)}%`, rest = Math.ceil(n * 0.05);
  const run = (e: Element, r: number[][], i: number, j: number, say: (v: number[]) => Keyframe) => {
    const moves = (k: number) => k < n && !same(r[k], r[k + 1], i, j);
    let first = true;
    for (let k = 0; k < n; k++) {
      if (!moves(k)) continue;
      let end = k + 1;
      for (let m = end; m < n && m <= end + rest; m++) if (moves(m)) end = m + 1;
      const keys: Keyframe[] = [];
      for (let m = k; m <= end; m++) {
        const offset = (m - k) / (end - k);
        if (m > k && m < end && same(r[m], r[m - 1], i, j) && same(r[m], r[m + 1], i, j)) continue;
        if (m > k && i === 0 && Math.abs(r[m][0] - r[m - 1][0]) > far) keys.push({ ...say(r[m - 1]), offset });   // it jumps into place, it does not fly past
        keys.push({ ...say(r[m]), offset });
      }
      runs.push(hang(e, keys, part, spot(k), spot(end), first ? 'both' : 'forwards'));
      first = false; k = end - 1;
    }
  };
  all.forEach((e, i) => {
    const deep = rows[i].some(v => v[5] || v[6]);
    run(e, rows[i], 0, 10, v => ({ transform: `translate(${v[2].toFixed(2)}%, ${v[3].toFixed(2)}%) ${deep ? `perspective(${v[9] || 1000}px) ` : ''}translate(${v[0].toFixed(1)}px, ${v[1].toFixed(1)}px) rotate(${v[4].toFixed(2)}deg) ${deep ? `rotateY(${v[6].toFixed(2)}deg) rotateX(${v[5].toFixed(2)}deg) ` : ''}scale(${v[7].toFixed(4)}, ${v[8].toFixed(4)})` }));
    run(e, rows[i], 10, 11, v => ({ opacity: String(+v[10].toFixed(3)) }));
    if (rows[i].some(v => v[11] !== rows[i][0][11])) run(e, rows[i], 11, 12, v => ({ zIndex: String(Math.round(v[11])) }));   // which one is in front changes too, like the ghost cards passing each other
    if (e.style.visibility === 'hidden') e.style.visibility = 'inherit';
  });
  return () => runs.forEach(f => f());
}
// what cannot ride along (a number, who is named, which list is there) is told how far the story is
export const follow = (part: Element, tell: (p: number) => void) => ScrollTrigger.create({ trigger: part, start: 'top top', end: 'bottom bottom', onUpdate: s => tell(s.progress), onRefresh: s => tell(s.progress) });

// A painting comes up as a card while the last one is still leaving as one (leave, below), so the two are always seen together on one plain
// colour. hold is the part that gets pinned, box is the card. The words come in on the way.
export function arrive(box: HTMLElement, hold: HTMLElement = box, words: gsap.TweenTarget = null) {
  const { small, lean } = card();
  // a phone folds the cards by itself (app/phone.css)
  if (!own()) gsap.timeline({ scrollTrigger: { trigger: hold, start: 'top bottom', end: 'top top', scrub: close(), invalidateOnRefresh: true } }).add(unfold(box, { small, lean: -lean }));
  if (words) gsap.from(words, { autoAlpha: 0, duration: 0.45, ease: 'power2.out', scrollTrigger: { trigger: hold, start: 'top 45%', toggleActions: 'play none none reverse' } });
}
// The painting you were in folds up into a card again and floats off. While it still fills the screen the colour behind it has already
// become the next section's (.turned in the styles), so there is never a seam. Its words go first (data-fade), and the shade behind them.
export function leave(box: HTMLElement) {
  const part = box.closest<HTMLElement>('section')!, { small, lean } = card();
  if (own()) return void ScrollTrigger.create({ trigger: part, start: 'bottom bottom', onEnter: () => part.classList.add('turned'), onLeaveBack: () => part.classList.remove('turned') });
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
