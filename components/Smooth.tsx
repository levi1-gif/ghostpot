'use client';
import { gsap, ScrollTrigger, ScrollSmoother, useGSAP, land, MOVE } from '../lib/motion';

// Scrolling for the landing page: smooth on a computer, the phone's own scrolling on a phone.
// Must come before the sections, so they measure themselves inside it.
export default function Smooth() {
  useGSAP(() => {
    if (matchMedia('(hover: hover) and (min-width: 600px)').matches && matchMedia(MOVE).matches) ScrollSmoother.create({ wrapper: '#smooth-wrapper', content: '#smooth-content', smooth: 0.9, effects: false });
  });
  useGSAP((_, safe) => {
    let off = () => {};
    const id = requestAnimationFrame(safe!(() => {
      // only what is on screen, or about to be, is kept ready on the graphics chip (.moving in the styles)
      document.querySelectorAll<HTMLElement>('main > section, .foot').forEach(s => ScrollTrigger.create({ trigger: s, start: 'top 160%', end: 'bottom -60%', toggleClass: 'moving' }));
      // a layer on the graphics chip keeps the size it was drawn at, so a painting the camera has zoomed into goes soft.
      // So the layers are only kept while the page moves: once it has been still for a moment they are let go (.rest in the styles),
      // and the browser draws every picture again, sharp, at the size it is now.
      const root = document.documentElement;
      let rest = 0;
      const moved = () => { root.classList.remove('rest'); clearTimeout(rest); rest = window.setTimeout(() => root.classList.add('rest'), 1300); };
      addEventListener('scroll', moved, { passive: true }); moved();
      off = () => { removeEventListener('scroll', moved); clearTimeout(rest); root.classList.remove('rest'); };
      // each section sinks back as the next one slides over it
      if (matchMedia(MOVE).matches) document.querySelectorAll<HTMLElement>('[data-deep]').forEach(d => {
        const t = gsap.timeline({ defaults: { ease: 'none', duration: 1, immediateRender: false }, scrollTrigger: { trigger: d.closest('section'), start: () => ScrollTrigger.getAll().find(t => t.pin && d.closest('section')!.contains(t.pin))?.end ?? 'bottom bottom', end: () => '+=' + innerHeight, scrub: true, invalidateOnRefresh: true } })
          .fromTo(d, { y: 0, scale: 1, transformOrigin: '50% 100%' }, { y: () => innerHeight * 0.28, scale: 0.94 }, 0)
          // words marked data-ride stay ahead of the next section instead of sinking into its edge. .3 cancels the sinking, more pulls away
          .add(Array.from(d.querySelectorAll<HTMLElement>('[data-ride]'), r => gsap.fromTo(r, { y: 0 }, { y: () => -innerHeight * +r.dataset.ride!, ease: 'none', duration: 1, immediateRender: false })), 0);
        const dusk = d.querySelector('.dusk');
        if (dusk) t.fromTo(dusk, { opacity: 0 }, { opacity: 0.85 }, 0);
      });
      // the frame's lines shrink away while one section slides over another, and draw themselves again in the new one
      if (matchMedia(MOVE).matches) {
        const bar = document.querySelector('.bar')!, flat = bar.querySelectorAll<HTMLElement>(':scope > .ln.h'), tall = bar.querySelectorAll<HTMLElement>(':scope > .ln.v'), bit = bar.querySelector<HTMLElement>(':scope > .ln.x')!;
        const draw = (p: number) => {
          const out = p < 0.5, size = gsap.utils.clamp(0, 1, Math.abs(p - 0.5) * 2.5 - 0.1);
          flat.forEach(l => { l.style.transformOrigin = out ? '100% 50%' : '0 50%'; l.style.transform = `scaleX(${size})`; });
          tall.forEach(l => { l.style.transformOrigin = out ? '50% 100%' : '50% 0'; l.style.transform = `scaleY(${size})`; });
          bit.style.visibility = size > 0.97 ? '' : 'hidden'; bar.classList.toggle('away', size < 0.5);
        };
        document.querySelectorAll<HTMLElement>('main > section + section, .foot').forEach(s => ScrollTrigger.create({ trigger: s, start: 'top bottom', end: 'top top', onUpdate: t => draw(t.progress), onLeave: () => draw(1), onLeaveBack: () => draw(0) }));
      }
      // the lines in the plain colour draw themselves as you scroll into them, and shrink again as the painting takes over
      if (matchMedia(MOVE).matches) document.querySelectorAll<HTMLElement>(':is(section, .foot) > .lines, .yard .lines').forEach(l => {
        gsap.timeline({ defaults: { ease: 'power1.inOut', duration: 1 }, scrollTrigger: { trigger: l.closest('section, .foot'), start: 'top 96%', end: 'top 20%', scrub: 0.4 } })
          .from(l.querySelectorAll('.v'), { scaleY: 0, stagger: 0.15 }, 0).from(l.querySelectorAll('.h'), { scaleX: 0, stagger: 0.15 }, 0.2).from(l.querySelectorAll('.cross'), { scale: 0, rotation: 90, duration: 0.4, stagger: 0.06 }, 0.8);
        const gone = gsap.timeline({ defaults: { ease: 'power1.inOut', duration: 1, immediateRender: false }, scrollTrigger: l.closest('.yard') ? undefined : { trigger: l.closest('section, .foot'), start: () => 'top top-=' + innerHeight * 0.08, end: () => '+=' + innerHeight * 0.5, scrub: 0.4, invalidateOnRefresh: true } });
        if (!l.closest('.yard')) gone.fromTo(l.querySelectorAll('.v'), { scaleY: 1, transformOrigin: '50% 0' }, { scaleY: 0, transformOrigin: '50% 100%' }, 0).fromTo(l.querySelectorAll('.h'), { scaleX: 1 }, { scaleX: 0, transformOrigin: '100% 50%' }, 0).fromTo(l.querySelectorAll('.cross'), { opacity: 0.75 }, { opacity: 0, duration: 0.3 }, 0);
      });
      ScrollTrigger.refresh();
      // if a section changes height after this, everything below it would animate too early or too late, so it is all measured again
      const parts = [...document.querySelectorAll<HTMLElement>('main > section, .foot')], size = () => parts.reduce((n, p) => n + p.offsetHeight, 0);
      let known = size(), soon = 0;
      const note = () => { known = size(); };
      ScrollTrigger.addEventListener('refresh', note);
      const watch = new ResizeObserver(() => { if (Math.abs(size() - known) < 2) return; clearTimeout(soon); soon = window.setTimeout(() => ScrollTrigger.refresh(), 200); });
      parts.forEach(p => watch.observe(p, { box: 'border-box' }));
      const before = off;
      off = () => { before(); watch.disconnect(); clearTimeout(soon); ScrollTrigger.removeEventListener('refresh', note); };
      // arriving from another page straight to a section
      const spot = location.hash.length > 1 && document.querySelector(location.hash);
      if (spot) { const s = ScrollSmoother.get(), y = land(location.hash); if (s) s.scrollTo(y, false); else scrollTo(0, y); }
    }));
    return () => { cancelAnimationFrame(id); off(); };
  });
  return null;
}
