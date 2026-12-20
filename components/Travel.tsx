'use client';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { trip, MOVE } from '../lib/motion';
import { LOCKED, me, next } from '../lib/me';

// Moving between pages: the page you leave tips back into a folder card and flies off at the top, while the next one swings up from below and opens, on a plain
// colour. It is the movement of the landing page, only between two real pages. The browser takes a picture of both and moves those (the styles are under
// "from one page to the next"), so nothing is drawn twice and nothing jumps when the new page is there.
const BETWEEN = ['#c9b8ec', '#ffc39b', '#93d1a5', '#e5bd68', '#7fced6'];
type Turning = Document & { startViewTransition?: (work: () => Promise<void>) => { finished: Promise<void> } };

export default function Travel() {
  const router = useRouter(), path = usePathname(), arrived = useRef<(() => void) | null>(null);

  useEffect(() => {
    const shut = () => document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach(d => d.close());
    const leave = (href: string) => {
      if (LOCKED.includes(href.split(/[?#]/)[0]) && me.get() === null) { next.set(href); href = '/enter'; if (location.pathname === href) return shut(); }
      trip.count++;
      const page = document as Turning, root = document.documentElement;
      if (!page.startViewTransition || !matchMedia(MOVE).matches || href.split(/[?#]/)[0] === location.pathname) { shut(); return router.push(href); }
      root.style.setProperty('--between', BETWEEN[trip.count % BETWEEN.length]); root.classList.toggle('from-menu', !!document.querySelector('.menu[open]'));
      // the menu or a window that is open is part of the page you leave, so it goes up with it
      page.startViewTransition(() => new Promise<void>(done => { arrived.current = done; shut(); router.push(href); setTimeout(done, 3000); })).finished.catch(() => {}).finally(() => { root.style.removeProperty('--between'); root.classList.remove('from-menu'); });
    };
    const link = (e: Event) => { const a = (e.target as Element).closest?.('a'); return !a || a.target || a.hasAttribute('download') || a.origin !== location.origin || a.pathname === location.pathname ? null : a; };
    const click = (e: MouseEvent) => {
      const a = link(e); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault(); leave(a.pathname + a.search + a.hash);
    };
    // fetched as soon as a finger or a mouse comes near it, so the next page is there when they press
    const near = (e: Event) => { const a = link(e); if (a) router.prefetch(a.pathname + a.search); };
    const asked = (e: Event) => leave((e as CustomEvent<string>).detail), back = () => { trip.count++; };
    document.addEventListener('click', click); document.addEventListener('pointerover', near, { passive: true }); document.addEventListener('touchstart', near, { passive: true }); addEventListener('gp-travel', asked); addEventListener('popstate', back);
    return () => { document.removeEventListener('click', click); document.removeEventListener('pointerover', near); document.removeEventListener('touchstart', near); removeEventListener('gp-travel', asked); removeEventListener('popstate', back); };
  }, [router]);

  // the pages people go to most are fetched quietly once this one is done, so a press is answered at once, also on slow internet. Not for somebody who asked to save data
  useEffect(() => {
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const t = setTimeout(() => ['/', '/play', '/events', '/watch', '/enter', '/characters', '/leaderboard'].forEach(h => h !== location.pathname && router.prefetch(h)), 2500);
    return () => clearTimeout(t);
  }, [router, path]);

  // the new page stands there: let it swing up
  useLayoutEffect(() => { arrived.current?.(); arrived.current = null; }, [path]);
  return null;
}
