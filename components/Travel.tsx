'use client';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { gsap, ScrollSmoother, useGSAP, unfold, trip, MOVE } from '../lib/motion';
import { SCENE_OF } from '../lib/data';
import { LOCKED, me, next } from '../lib/me';
import Scene from './Scene';

// Moving between pages: the next page's scene opens out of the spot you pressed, as a folder, its layers settling
// at different speeds, while the page you are leaving sinks back. The new page is waiting underneath.
export default function Travel() {
  const router = useRouter(), path = usePathname(), el = useRef<HTMLDivElement>(null), from = useRef(path), spot = useRef([0, 0]);
  const [to, setTo] = useState<string | null>(null), page = to?.split(/[?#]/)[0] ?? '';

  useEffect(() => {
    const leave = (href: string) => {
      if (LOCKED.includes(href.split(/[?#]/)[0]) && me.get() === null) { next.set(href); href = '/enter'; if (location.pathname === href) return; }
      trip.count++;
      if (matchMedia(MOVE).matches) { router.prefetch(href); setTo(href); } else router.push(href);
    };
    const click = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.('a');
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.origin !== location.origin || a.pathname === location.pathname) return;
      e.preventDefault(); spot.current = [e.clientX, e.clientY]; document.querySelector<HTMLDialogElement>('dialog[open]')?.close(); leave(a.pathname + a.search + a.hash);
    };
    const asked = (e: Event) => leave((e as CustomEvent<string>).detail);
    const back = () => { trip.count++; };
    document.addEventListener('click', click); addEventListener('gp-travel', asked); addEventListener('popstate', back);
    return () => { document.removeEventListener('click', click); removeEventListener('gp-travel', asked); removeEventListener('popstate', back); };
  }, [router]);

  useGSAP(() => {
    if (!to) return;
    const box = el.current!, q = gsap.utils.selector(el), [x, y] = spot.current;
    spot.current = [0, 0];
    // the old page sinks back. Skipped on phones, where held scenes would jump
    const old = document.querySelector(ScrollSmoother.get() ? '#smooth-wrapper' : 'main.app');
    if (old) gsap.to(old, { scale: 0.88, yPercent: -3, duration: 0.8, ease: 'power3.inOut' });
    gsap.timeline().call(() => router.push(to), [], 0.82)
      .add(unfold(box, { small: 0.06, lean: -8, ease: 'power3.inOut' }).duration(0.75), 0)
      // its folded corners open out flat just before it fills the screen
      .fromTo(box, { '--n': '64px' }, { '--n': '0px', duration: 0.25, ease: 'power2.in' }, 0.5)
      // opened from the keyboard there is no spot, so it opens from the middle
      .fromTo(box, { x: x ? x - innerWidth / 2 : 0, y: y ? y - innerHeight / 2 : 0 }, { x: 0, y: 0, duration: 0.75, ease: 'power3.inOut' }, 0)
      .fromTo(q('.cam'), { scale: 1.4 }, { scale: 1, duration: 0.95, ease: 'power3.out' }, 0.05).fromTo(q('.fg'), { scale: 2.2 }, { scale: 1, duration: 0.95, ease: 'power3.out' }, 0.05);
  }, { dependencies: [to], scope: el });

  useEffect(() => {
    if (from.current === path) return;
    from.current = path;
    if (!el.current) return;
    const clear = gsap.to(el.current, { autoAlpha: 0, duration: 0.3, delay: 0.12, ease: 'none', onComplete: () => setTo(null) });
    return () => { clear.progress(1); };
  }, [path]);

  if (!to) return null;
  const scene = SCENE_OF[page] ?? SCENE_OF[page.startsWith('/player/') ? '/join' : page.startsWith('/cup/') ? '/cup' : '/'];
  return <div ref={el} className={`travel ${scene.name}-ground`} aria-hidden="true"><Scene name={scene.name} fx={scene.fx} alt="" now /></div>;
}
