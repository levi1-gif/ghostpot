'use client';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { gsap, useGSAP, go, opened, MOVE } from '../lib/motion';
import { FIGHTERS, PAGES } from '../lib/data';
import { EYES } from '../lib/look';
import { me } from '../lib/me';
import { Eyes, Mask, Wordmark } from './Eyes';

const LEFT = [['Games', '#games'], ['Match', '#match']], RIGHT = [['Fans', '#fans'], ['Characters', '#characters']];

// What stays on screen on every page: the name, the game dock and the mask ring menu.
// It also runs the wandering eyes and the blinking.
export default function Frame() {
  const path = usePathname(), home = path === '/';
  const el = useRef<HTMLDivElement>(null), menu = useRef<HTMLDialogElement>(null);
  const [here, setHere] = useState(''), [near, setNear] = useState(-1), who = me.use();

  useGSAP(() => {
    const root = document.documentElement, mm = gsap.matchMedia();
    const at = { x: 0, y: 0 }, put = () => { root.style.setProperty('--lx', at.x.toFixed(3)); root.style.setProperty('--ly', at.y.toFixed(3)); };
    const x = gsap.quickTo(at, 'x', { duration: 0.5, ease: 'power3', onUpdate: put }), y = gsap.quickTo(at, 'y', { duration: 0.5, ease: 'power3', onUpdate: put });
    mm.add(MOVE, () => {
      const look = (e: PointerEvent) => { if (e.pointerType === 'mouse') { x((e.clientX / innerWidth - 0.5) * 2); y((e.clientY / innerHeight - 0.5) * 2); } };
      addEventListener('pointermove', look, { passive: true });
      // with no mouse to follow, the eyes look around on their own
      const wander = matchMedia('(hover: hover)').matches ? null : gsap.timeline({ repeat: -1 }).call(() => { x(gsap.utils.random(-1, 1)); y(gsap.utils.random(-1, 1)); }, [], 1.6).to({}, { duration: 1.8 });
      // every ghost on the page blinks now and then
      const blink = gsap.timeline({ repeat: -1, repeatDelay: 4.2 }).call(() => root.classList.add('blink'), [], 1).call(() => root.classList.remove('blink'), [], 1.6);
      if (home) {
        const rise = gsap.from('.dock', { yPercent: 180, duration: 1.1, ease: 'expo.out', paused: true });
        opened.then(() => rise.play());
      }
      return () => { removeEventListener('pointermove', look); wander?.kill(); blink.kill(); root.classList.remove('blink'); };
    });
  });

  // the landing page says which section is on screen
  useEffect(() => {
    const at = (e: Event) => setHere((e as CustomEvent<string>).detail);
    setHere(''); addEventListener('gp-here', at);
    return () => removeEventListener('gp-here', at);
  }, [path]);

  const { contextSafe } = useGSAP({ scope: menu });
  const show = contextSafe(() => {
    menu.current!.showModal();
    if (matchMedia(MOVE).matches) gsap.timeline({ defaults: { ease: 'expo.out', duration: 1.1 } })
      .fromTo('.wheel', { '--turn': -150, '--far': 0.25 }, { '--turn': 0, '--far': 1 }, 0)
      .fromTo('.wheel li', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4, stagger: 0.05, ease: 'none' }, 0);
  });
  const jump = (e: React.MouseEvent, to: string) => { if (home) { e.preventDefault(); menu.current?.close(); go(to); } };
  const tab = ([n, h]: string[]) => <a key={h} href={home ? h : '/' + h} aria-current={(home && here === h) || undefined} onClick={e => jump(e, h)}>{n}</a>;

  // away from home the dock moves between pages instead of sections
  const page = (n: string, h: string, wide = false) => <a key={h} className={wide ? 'wide' : undefined} href={h} aria-current={path === h ? 'page' : undefined}>{n}</a>;

  return (
    <>
      <div ref={el} className="frame">
        <a className="tab" href="/" onClick={e => home && jump(e, '#top')}><Wordmark /></a>
        {who !== undefined && <a className="you" href="/enter">{who ? <><Mask finish={FIGHTERS[who.look.mask].mask} eye={EYES[who.look.eye].c} />{who.name}</> : 'Sign in'}</a>}
        <nav className="dock" aria-label="Main">
          <div className="plate">{home && <i className="progress" />}</div>
          <button type="button" onClick={show}>Menu</button>{home ? <>{tab(LEFT[0])}{tab(LEFT[1])}</> : <>{page('Join', '/join')}{page('Characters', '/characters', true)}</>}
          <a className="go" href="/play" aria-current={path === '/play' ? 'page' : undefined}>Play</a>
          {home ? <>{tab(RIGHT[0])}{tab(RIGHT[1])}{page('Ranks', '/leaderboard', true)}</> : <>{page('Watch', '/watch')}{page('Ranks', '/leaderboard')}{page('Rules', '/rules', true)}</>}
        </nav>
      </div>
      <dialog ref={menu} className="menu" aria-label="Menu">
        <ul className="wheel" onPointerLeave={() => setNear(-1)}>
          {PAGES.map((p, i) => (
            <li key={p.href} style={{ ['--i' as string]: i }} className={near >= 0 && near !== i ? 'dim' : ''}>
              <a href={p.href} aria-current={path === p.href ? 'page' : undefined} onClick={e => p.href === path && (e.preventDefault(), menu.current?.close(), home && go('#top'))} onPointerEnter={() => setNear(i)} onFocus={() => setNear(i)} onBlur={() => setNear(-1)}><Mask finish={p.mask} eye={p.eye} mood={near === i ? 'happy' : 'calm'} /><b>{p.name}</b></a>
            </li>
          ))}
        </ul>
        <p className="hub" aria-hidden="true" style={{ ['--eye' as string]: near >= 0 ? PAGES[near].eye : '#fff' }}><Eyes mood={near >= 0 ? 'happy' : 'calm'} /><span>{near >= 0 ? PAGES[near].says : 'Pick a mask'}</span></p>
        <button type="button" className="shut" onClick={() => menu.current?.close()}>Close</button>
      </dialog>
    </>
  );
}
