'use client';
import { gsap, ScrollTrigger, ScrollSmoother, useGSAP, folds, lag, land, leave, native, opened, own, touch, MOVE } from '../lib/motion';

// Scrolling for the landing page: smooth on a computer, the phone's own scrolling on a phone.
// Must come before the sections, so they measure themselves inside it.

// On a phone a scene that is not told yet waits out of sight, and the browser does not load a picture it cannot see coming. The painting then popped in after you had already
// arrived. So once the first screen is up the rest is fetched quietly, top to bottom, three at a time, and opened ahead.
async function ahead(page: HTMLElement, left: () => boolean) {
  const all = [...page.querySelectorAll<HTMLImageElement>('img[loading="lazy"]')];
  await opened;
  await Promise.all([0, 1, 2].map(async () => {
    for (let p = all.shift(); p && !left(); p = all.shift()) {
      const pic = p; pic.loading = 'eager';
      if (!pic.complete) await new Promise(done => { pic.addEventListener('load', done, { once: true }); pic.addEventListener('error', done, { once: true }); });
      await pic.decode().catch(() => {});
    }
  }));
}
export default function Smooth() {
  useGSAP(() => {
    if (matchMedia('(hover: hover) and (min-width: 600px)').matches && matchMedia(MOVE).matches) ScrollSmoother.create({ wrapper: '#smooth-wrapper', content: '#smooth-content', smooth: 0.9, effects: false });
    // before the sections set themselves up: a phone has its own styles for their scenes (app/phone.css)
    const page = document.getElementById('smooth-content')!; let gone = false;
    // .hand: the script moves the scenes, not the browser (native in lib/motion.ts)
    if (own()) { page.classList.add('easy'); if (!native()) page.classList.add('hand'); ahead(page, () => gone); }
    return () => { gone = true; page.classList.remove('easy', 'hand'); };
  });
  useGSAP((_, safe) => {
    let off = () => {};
    const id = requestAnimationFrame(safe!(() => {
      // only what is on screen, or about to be, is kept ready on the graphics chip (.moving in the styles)
      document.querySelectorAll<HTMLElement>('main > section, .foot').forEach(s => ScrollTrigger.create({ trigger: s, start: 'top 160%', end: 'bottom -60%', toggleClass: 'moving' }));
      // and on a phone the rest is not drawn at all (.lean in the styles): every picture in the page costs it time on every frame, also the ones far out of sight
      if (touch()) document.getElementById('smooth-content')!.classList.add('lean');
      // a layer on the graphics chip keeps the size it was drawn at, so a painting the camera has zoomed into goes soft.
      // So the layers are only kept while the page moves: once it has been still for a moment they are let go (.rest in the styles),
      // and the browser draws every picture again, sharp, at the size it is now. Not on a phone: a thumb stops and starts all the time, and drawing
      // it all again each time made the page freeze under it. Its screen is so fine that you do not see the difference.
      const root = document.documentElement;
      let rest = 0; const carried: HTMLElement[] = [];
      const moved = () => { root.classList.remove('rest'); clearTimeout(rest); rest = window.setTimeout(() => root.classList.add('rest'), 1300); };
      if (!touch()) { addEventListener('scroll', moved, { passive: true }); moved(); }
      const flat = own() && !native() ? folds() : () => {};
      off = () => { flat(); removeEventListener('scroll', moved); clearTimeout(rest); root.classList.remove('rest'); };
      // a painting leaves the way it came: as a card
      if (matchMedia(MOVE).matches) document.querySelectorAll<HTMLElement>('[data-deep]').forEach(leave);
      // the frame's lines shrink away while one section slides over another, and draw themselves again in the new one
      if (own()) {
        // on a phone they do it once, in their own time, when the next section reaches the middle. Following the thumb would draw the whole frame again on every step
        const bar = document.querySelector('.bar')!, flat = bar.querySelectorAll<HTMLElement>(':scope > .ln.h'), tall = bar.querySelectorAll<HTMLElement>(':scope > .ln.v'), bit = bar.querySelector<HTMLElement>(':scope > .ln.x')!;
        const draw = (l: HTMLElement, way: string, out: string, back: string) => l.animate([{ transform: `${way}(1)`, transformOrigin: out, easing: 'cubic-bezier(.6, 0, .8, .3)' }, { transform: `${way}(0)`, transformOrigin: out, offset: 0.4 }, { transform: `${way}(0)`, transformOrigin: back, offset: 0.4, easing: 'cubic-bezier(.2, .7, .2, 1)' }, { transform: `${way}(1)`, transformOrigin: back }], { duration: 900 });
        let runs: Animation[] = [];
        const again = () => { if (runs.some(r => r.playState === 'running')) return; runs = [...[...flat].map(l => draw(l, 'scaleX', '100% 50%', '0 50%')), ...[...tall].map(l => draw(l, 'scaleY', '50% 100%', '50% 0')), bit.animate([{ opacity: 1 }, { opacity: 0, offset: 0.1 }, { opacity: 0, offset: 0.8 }, { opacity: 1 }], { duration: 900 })]; };
        document.querySelectorAll<HTMLElement>('main > section + section, .foot').forEach(s => ScrollTrigger.create({ trigger: s, start: 'top 50%', onEnter: again, onLeaveBack: again }));
      } else if (matchMedia(MOVE).matches) {
        const bar = document.querySelector('.bar')!, flat = bar.querySelectorAll<HTMLElement>(':scope > .ln.h'), tall = bar.querySelectorAll<HTMLElement>(':scope > .ln.v'), bit = bar.querySelector<HTMLElement>(':scope > .ln.x')!;
        const draw = (p: number) => {
          const out = p < 0.5, size = gsap.utils.clamp(0, 1, Math.abs(p - 0.5) * 2.5 - 0.1);
          flat.forEach(l => { l.style.transformOrigin = out ? '100% 50%' : '0 50%'; l.style.transform = `scaleX(${size})`; });
          tall.forEach(l => { l.style.transformOrigin = out ? '50% 100%' : '50% 0'; l.style.transform = `scaleY(${size})`; });
          bit.style.visibility = size > 0.97 ? '' : 'hidden'; bar.classList.toggle('away', size < 0.5);
        };
        // they run to where they should be in their own time, so a quick flick of the thumb still shows them being drawn. at counts the sections: 2.5 is halfway from the second to the third
        const now = { at: 0 }, go = gsap.quickTo(now, 'at', { duration: touch() ? 0.45 : 0.2, ease: 'power2.out', onUpdate: () => { const p = now.at - Math.floor(now.at); draw(p < 0.001 || p > 0.999 ? 1 : p); } });
        const to = (at: number) => { if (Math.abs(at - now.at) > 1.2) go(at, at - Math.sign(at - now.at)); else go(at); };   // after a big jump only the last section counts
        document.querySelectorAll<HTMLElement>('main > section + section, .foot').forEach((s, i) => ScrollTrigger.create({ trigger: s, start: 'top bottom', end: 'top top', onUpdate: t => to(i + t.progress) }));
      }
      // the lines in the plain colour draw themselves as you scroll into them, and shrink again as the painting takes over
      if (own()) document.querySelectorAll<HTMLElement>(':is(section, .foot) > .lines, :is(.slab, .yard) .lines').forEach(l => {
        l.classList.add('inks');   // a phone draws them by itself (.inks in app/phone.css), it is only told when
        ScrollTrigger.create({ trigger: l.closest('section, .foot'), start: 'top 92%', onEnter: () => l.classList.add('inked'), onLeaveBack: () => l.classList.remove('inked') });
      });
      else if (matchMedia(MOVE).matches) document.querySelectorAll<HTMLElement>(':is(section, .foot) > .lines, :is(.slab, .yard) .lines').forEach(l => {
        gsap.timeline({ defaults: { ease: 'power1.inOut', duration: 1 }, scrollTrigger: { trigger: l.closest('section, .foot'), start: 'top 96%', end: 'top 20%', scrub: lag() } })
          .from(l.querySelectorAll('.v'), { scaleY: 0, duration: 0.7, ease: 'power2.out' }, 0).from(l.querySelectorAll('.h'), { scaleX: 0, stagger: 0.15 }, 0.2).from(l.querySelectorAll('.cross'), { scale: 0, rotation: 90, duration: 0.4, stagger: 0.06 }, 0.8);
        const gone = gsap.timeline({ defaults: { ease: 'power1.inOut', duration: 1, immediateRender: false }, scrollTrigger: l.closest('.yard') ? undefined : { trigger: l.closest('section, .foot'), start: () => 'top top-=' + innerHeight * 0.08, end: () => '+=' + innerHeight * 0.5, scrub: lag(), invalidateOnRefresh: true } });
        if (!l.closest('.yard')) gone.fromTo(l.querySelectorAll('.v'), { scaleY: 1, transformOrigin: '50% 0' }, { scaleY: 0, transformOrigin: '50% 100%' }, 0).fromTo(l.querySelectorAll('.h'), { scaleX: 1 }, { scaleX: 0, transformOrigin: '100% 50%' }, 0).fromTo(l.querySelectorAll('.cross'), { opacity: 0.75 }, { opacity: 0, duration: 0.3 }, 0);
      });
      // and they come out from behind the card that leaves, in one piece: the section above carries the same lines on, right down to the edge where these begin
      if (matchMedia(MOVE).matches) document.querySelectorAll<HTMLElement>('main > section').forEach(s => {
        const next = s.nextElementSibling?.querySelector('.lines') ?? s.parentElement?.parentElement?.querySelector('.foot > .lines');
        if (!next || !s.querySelector('[data-deep]')) return;
        const more = document.createElement('div'); more.className = 'lines carry'; more.setAttribute('aria-hidden', 'true'); more.style.color = getComputedStyle(next).color;
        next.querySelectorAll<HTMLElement>('.v').forEach(v => { const l = document.createElement('i'); l.className = 'ln v'; l.style.left = v.style.left; if (getComputedStyle(v).display !== 'none') more.append(l); });
        s.append(more); carried.push(more);
      });
      ScrollTrigger.refresh();
      // if a section changes height after this, everything below it would animate too early or too late, so it is all measured again
      const parts = [...document.querySelectorAll<HTMLElement>('main > section, .foot')], size = () => parts.reduce((n, p) => n + p.offsetHeight, 0);
      let known = size(), soon = 0;
      const note = () => { known = size(); };
      ScrollTrigger.addEventListener('refresh', note);
      const watch = new ResizeObserver(() => { if (Math.abs(size() - known) < 2) return; clearTimeout(soon); soon = window.setTimeout(() => ScrollTrigger.refresh(true), 200); });
      parts.forEach(p => watch.observe(p, { box: 'border-box' }));
      const before = off;
      off = () => { before(); carried.forEach(c => c.remove()); watch.disconnect(); clearTimeout(soon); ScrollTrigger.removeEventListener('refresh', note); };
      // arriving from another page straight to a section
      const spot = location.hash.length > 1 && document.querySelector(location.hash);
      if (spot) { const s = ScrollSmoother.get(), y = land(location.hash); if (s) s.scrollTo(y, false); else scrollTo(0, y); }
    }));
    return () => { cancelAnimationFrame(id); off(); };
  });
  return null;
}
