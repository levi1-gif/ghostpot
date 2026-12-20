'use client';
import { useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { gsap, useGSAP, opened, top, touch, MOVE } from '../lib/motion';
import { FIGHTERS, MORE, PAGES } from '../lib/data';
import { DECK } from '../lib/deck';
import { BACKS, EYES } from '../lib/look';
import { me } from '../lib/me';
import { pageFor } from '../lib/names';
import { Mask, Wordmark } from './Eyes';
import Portrait from './Portrait';

// The frame around every page: thin lines, a menu button, the name, and Play in the corner. Nothing is filled in, so the page shows
// through. The menu holds every page: the four people use every day big on the left, the others next to them. This also runs the wandering eyes and the blinking.
export default function Frame() {
  const path = usePathname(), home = path === '/', bar = useRef<HTMLElement>(null), menu = useRef<HTMLDialogElement>(null), who = me.use();
  const mine = who ? pageFor(who.name) : '/profile', hrefOf = (h: string) => (h === '/profile' ? mine : h), guide = (i: number) => (PAGES[i].href === '/profile' && who ? who.look : DECK[i]);
  const now = Math.max(PAGES.findIndex(p => hrefOf(p.href) === path), 0), [at, setAt] = useState<number | null>(null);   // the page being pointed at, null while the menu is shut

  useGSAP(() => {
    const root = document.documentElement;
    // every ghost on the page listens to these two numbers, so on a phone they wait until the page stands still. They used to redraw the whole page in the middle of a swipe
    const hand = touch(); let moved = 0; const still = () => !hand || performance.now() - moved > 700, note = () => { moved = performance.now(); }; if (hand) addEventListener('scroll', note, { passive: true });
    const at = { x: 0, y: 0 }, put = () => { if (!still()) return; root.style.setProperty('--lx', at.x.toFixed(2)); root.style.setProperty('--ly', at.y.toFixed(2)); };
    const x = gsap.quickTo(at, 'x', { duration: 0.5, ease: 'power3', onUpdate: put }), y = gsap.quickTo(at, 'y', { duration: 0.5, ease: 'power3', onUpdate: put });
    gsap.matchMedia().add(MOVE, () => {
      const look = (e: PointerEvent) => { if (e.pointerType === 'mouse') { x((e.clientX / innerWidth - 0.5) * 2); y((e.clientY / innerHeight - 0.5) * 2); } };
      addEventListener('pointermove', look, { passive: true });
      // with no mouse to follow, the eyes look around on their own
      const wander = matchMedia('(hover: hover)').matches ? null : gsap.timeline({ repeat: -1 }).call(() => { if (still()) { x(gsap.utils.random(-1, 1)); y(gsap.utils.random(-1, 1)); } }, [], 1.6).to({}, { duration: 1.8 });
      // every ghost on the page blinks now and then
      const blink = gsap.timeline({ repeat: -1, repeatDelay: 4.2 }).call(() => { if (still()) root.classList.add('blink'); }, [], 1).call(() => root.classList.remove('blink'), [], 1.6);
      if (home) {
        // the lines draw themselves as the loader clears
        const q = gsap.utils.selector(bar), draw = gsap.timeline({ paused: true, defaults: { duration: 1.1, ease: 'expo.inOut' } }).from(q('.ln.h'), { scaleX: 0 }, 0).from(q('.ln.v'), { scaleY: 0 }, 0.1).from(q('.more, .home, .go, .you'), { autoAlpha: 0, y: -14, duration: 0.6, stagger: 0.06, ease: 'power3.out' }, 0.35);
        opened.then(() => draw.play());
      }
      return () => { removeEventListener('pointermove', look); removeEventListener('scroll', note); wander?.kill(); blink.kill(); root.classList.remove('blink'); };
    });
  });

  // The frame has no ground of its own, so it takes the text colour of whatever is under the menu button: white on a painting, ink on plain colour.
  // Away from the landing page it also makes room: once you scroll the name goes, and on a phone the whole bar hides on the way down.
  useGSAP(() => {
    const el = bar.current!, hand = touch(); let last = 0, was = scrollY, seen = -1;
    const see = (t: number) => {
      if (t - last < 0.14 || document.hidden) return; last = t;
      const y = scrollY;
      // on a phone: nothing to look at again while the page stands still, apart from now and then, for what moves by itself
      if (hand) { if (y === seen && t % 1 > 0.16) return; seen = y; }
      const m = el.querySelector('.more')!.getBoundingClientRect();
      const hit = document.elementsFromPoint(m.left + m.width / 2, Math.max(m.top, 8) + m.height / 2).find(e => !el.contains(e) && !e.closest('#loader, .menu'));
      const [r, g, u] = hit ? getComputedStyle(hit).color.match(/[\d.]+/g)!.map(Number) : [0, 0, 0];
      el.classList.toggle('on-dark', r * 0.3 + g * 0.6 + u * 0.1 > 140);
      el.classList.toggle('past', !home && y > 40); el.classList.toggle('down', y > 40);
      // on the landing page the name steps aside while words slide under it. Not while the bar is away: looking at what is under it costs a phone time while you scroll
      if (home && !(hand && el.classList.contains('off') && y > was)) {
        const n = el.querySelector('.home')!.getBoundingClientRect();
        // or while a card passes there whose colour is not the one under the menu button
        const at = document.elementsFromPoint(n.left + n.width * 0.6, n.top + n.height / 2).find(e => !el.contains(e) && !e.closest('#loader, .menu')), [a, b, c] = at ? getComputedStyle(at).color.match(/[\d.]+/g)!.map(Number) : [r, g, u];
        el.classList.toggle('under', (a * 0.3 + b * 0.6 + c * 0.1 > 140) !== el.classList.contains('on-dark') || [0.2, 0.8].some(x => [0.4, 1.05].some(v => document.elementsFromPoint(n.left + n.width * x, n.top + n.height * v).some(e => !el.contains(e) && !e.closest('#loader, .menu') && e.closest('h2, h3, p, .name, .slate, .prize-box .cut')))));
      }
      // at the bottom of a page it is there again: the menu is the only way on
      if ((home && innerWidth >= 600) || y < 40 || y < was - 6 || y + innerHeight > document.documentElement.scrollHeight - 60) el.classList.remove('off'); else if (y > was + 6) el.classList.add('off');
      was = y;
    };
    gsap.ticker.add(see);
    return () => gsap.ticker.remove(see);
  }, { dependencies: [home], revertOnUpdate: true });

  const { contextSafe } = useGSAP({ scope: menu });
  const show = contextSafe(() => {
    setAt(now); menu.current!.showModal();
    if (matchMedia(MOVE).matches) gsap.timeline().fromTo(menu.current, { yPercent: -100 }, { yPercent: 0, duration: 0.5, ease: 'expo.out', clearProps: 'transform' }, 0)
      .fromTo('.names li', { yPercent: 60, rotation: 4, autoAlpha: 0 }, { yPercent: 0, rotation: 0, autoAlpha: 1, duration: 0.7, stagger: 0.06, ease: 'expo.out', transformOrigin: '0 100%' }, 0.12).fromTo('.rest-links li', { y: 34, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.55, stagger: 0.035, ease: 'expo.out' }, 0.3)
      .from('.guide', { x: 120, rotation: 8, autoAlpha: 0, duration: 0.7, ease: 'expo.out', clearProps: 'all' }, 0.2);
  });
  const here = (h: string) => (path === h ? 'page' as const : undefined);
  const up = (e: React.MouseEvent) => { if (home) { e.preventDefault(); menu.current?.close(); top(); } };
  const lines = <><i className="ln h t" /><i className="ln h r" /><i className="ln h b" /><i className="ln v s" /><i className="ln v l" /><i className="ln v e" /><i className="ln x" /></>;
  // you, next to Play on every page, so your profile is always one press away
  const you = <a className="you" href={mine} aria-current={who && path === mine ? 'page' : undefined} aria-label={who ? `Your profile, ${who.name}` : 'Your profile. Sign in first'}><Mask finish={who ? FIGHTERS[who.look.mask].mask : 'bone'} eye={who ? EYES[who.look.eye].c : '#ff3048'} /><b>Profile</b></a>;

  return (
    <>
      <header ref={bar} className="bar">
        {lines}
        <button type="button" className="more" aria-label="Menu" onClick={show}><i /><i /><i /></button>
        <a className="home" href="/" onClick={up}><Wordmark /></a>
        {you}
        <a className="go" href="/play" aria-current={here('/play')}>Play</a>
      </header>
      <dialog ref={menu} className="menu" aria-label="Menu" onClose={() => setAt(null)}>
        <div className="bar">
          {lines}
          <button type="button" className="more shut" aria-label="Close" onClick={() => menu.current?.close()}><i /><i /><i /></button>
          <a className="home" href="/" onClick={up}><Wordmark /></a>
          {you}
          <a className="go" href="/play" aria-current={here('/play')}>Play</a>
        </div>
        <nav aria-label="Main"><ul className="names">{PAGES.map((p, i) => <li key={p.href}><i className="ln h" /><a href={hrefOf(p.href)} aria-current={here(hrefOf(p.href))} onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} onClick={e => { if (hrefOf(p.href) === path) { e.preventDefault(); menu.current?.close(); if (home) top(); } }}>{p.name}</a></li>)}</ul>
          <ul className="rest-links">{MORE.map(p => <li key={p.href}><a href={p.href} aria-current={here(p.href)} onClick={e => { if (p.href === path) { e.preventDefault(); menu.current?.close(); if (home) top(); } }}>{p.name}</a></li>)}</ul></nav>
        {at !== null && <div className="guide" aria-hidden="true"><div className="face" key={at} style={{ background: BACKS[guide(at).back].css }}><Portrait look={guide(at)} /></div></div>}
        <a className="me" href="/enter">{who ? <>Signed in as <b>{who.name}</b></> : <b>Sign in or make an account</b>}</a>
      </dialog>
    </>
  );
}
