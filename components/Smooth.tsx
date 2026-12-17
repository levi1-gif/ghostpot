'use client';
import { gsap, ScrollTrigger, ScrollSmoother, useGSAP, land, MOVE } from '../lib/motion';

// Scrolling for the landing page: smooth on a computer, the phone's own scrolling on a phone.
// Must come before the sections, so they measure themselves inside it.
export default function Smooth() {
  useGSAP(() => {
    if (matchMedia('(hover: hover) and (min-width: 900px)').matches && matchMedia(MOVE).matches) ScrollSmoother.create({ wrapper: '#smooth-wrapper', content: '#smooth-content', smooth: 0.9, effects: false });
    gsap.fromTo('.dock .progress', { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: true, refreshPriority: -10 } });
  });
  useGSAP((_, safe) => {
    const id = requestAnimationFrame(safe!(() => {
      const tell = (h: string) => dispatchEvent(new CustomEvent('gp-here', { detail: h }));
      document.querySelectorAll<HTMLElement>('main > section').forEach(s => ScrollTrigger.create({ trigger: s, start: 'top 45%', end: 'bottom 45%', onToggle: t => t.isActive && tell('#' + s.id) }));
      // each section sinks back as the next one slides over it
      if (matchMedia(MOVE).matches) document.querySelectorAll<HTMLElement>('[data-deep]').forEach(d => {
        gsap.timeline({ defaults: { ease: 'none', duration: 1, immediateRender: false }, scrollTrigger: { trigger: d.closest('section'), start: () => ScrollTrigger.getAll().find(t => t.pin && d.closest('section')!.contains(t.pin))?.end ?? 'bottom bottom', end: () => '+=' + innerHeight, scrub: true, invalidateOnRefresh: true } })
          .fromTo(d, { y: 0, scale: 1, '--sunk': 0 }, { y: () => innerHeight * 0.28, scale: 0.94, '--sunk': 1 }, 0)
          // words marked data-ride stay ahead of the next section instead of sinking into its edge. .3 cancels the sinking, more pulls away
          .add(Array.from(d.querySelectorAll<HTMLElement>('[data-ride]'), r => gsap.fromTo(r, { y: 0 }, { y: () => -innerHeight * +r.dataset.ride!, ease: 'none', duration: 1, immediateRender: false })), 0);
      });
      ScrollTrigger.refresh();
      // arriving from another page straight to a section
      const spot = location.hash.length > 1 && document.querySelector(location.hash);
      if (spot) { const s = ScrollSmoother.get(), y = land(location.hash); if (s) s.scrollTo(y, false); else scrollTo(0, y); }
    }));
    return () => cancelAnimationFrame(id);
  });
  return null;
}
