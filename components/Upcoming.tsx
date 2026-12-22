'use client';
import { useRef, useState } from 'react';
import { gsap, useGSAP, close, own, ride, MOVE } from '../lib/motion';
import { wide } from '../lib/art';
import { GAMES, coins, fullness, onWhat, playsOn, sides } from '../lib/data';
import { pick, startsAt, useCups, useShelf } from '../lib/me';
import type { CupView, EventView } from '../lib/views';
import { arena, prizeOf, whenOf } from './Nights';
import { Cuts, Lines } from './Scene';

const ROOM = 5;   // the list always has this much room, so the page below never jumps when it fills
const up = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
type Row = { c: CupView; name: string; what: string; when: string; href: string };

// What is coming, for anybody who opens the site: the owner's events first, then the next evening cups, each with the prize in plain sight.
// Pointing at one puts its arena and its prize in the folder next to the list.
export default function Upcoming() {
  const el = useRef<HTMLElement>(null), now = useCups(), { hidden } = useShelf(), [at, setAt] = useState(0);
  const events = (now?.events ?? []).filter((e): e is EventView => e.status === 'open' || e.status === 'playing'), cups = (now?.cups ?? []).filter(c => !hidden.includes(c.game)).sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.game - b.game);
  const rows: Row[] = [...events.map(e => ({ c: e, name: e.event, what: `${playsOn(e)}, ${sides(e.size)}${e.fee ? `, ${coins(e.fee)} to enter` : ''}${e.status === 'open' ? `, ${fullness(e).toLowerCase()}` : ''}`, when: whenOf(e), href: `/events?event=${e.id}` })), ...cups.map(c => ({ c, name: `${GAMES[c.game].name} cup`, what: `${fullness(c)}, 1v1${onWhat(c.device)}`, when: up(startsAt(c)), href: '/play' }))].slice(0, ROOM);
  const on = rows[Math.min(at, rows.length - 1)], go = (r: Row) => () => { if (!r.c.event) pick.set({ game: r.c.game, day: r.c.day }); };

  useGSAP(() => {
    gsap.matchMedia().add(MOVE, () => {
      const q = gsap.utils.selector(el), hold = q('.next-up')[0];
      gsap.from(q('h2 i'), { yPercent: 115, duration: 0.9, stagger: 0.09, ease: 'expo.out', scrollTrigger: { trigger: q('h2')[0], start: 'top 82%' } });
      gsap.from(q('header p'), { y: 30, autoAlpha: 0, duration: 0.8, delay: 0.3, ease: 'power3.out', scrollTrigger: { trigger: q('h2')[0], start: 'top 82%' } });
      // the prize stands straight: it only grows into its place
      if (own()) return ride(gsap.timeline({ paused: true }).fromTo(q('.prize-box'), { scale: 0.86 }, { scale: 1, ease: 'none', duration: 1 }), q('.prize-hold')[0] ?? hold, { from: 'entry 0%', to: 'entry 100%' });
      gsap.fromTo(q('.prize-box'), { scale: 0.86 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: hold, start: 'top bottom', end: 'top 34%', scrub: close(), invalidateOnRefresh: true } });
    });
  }, { scope: el });
  // the rows come in one after the other once they are here
  const here = rows.length > 0;
  useGSAP(() => { if (here && matchMedia(MOVE).matches) gsap.from('.slate li', { y: 44, autoAlpha: 0, duration: 0.7, stagger: 0.07, ease: 'power3.out', clearProps: 'transform,opacity,visibility', scrollTrigger: { trigger: '.slate', start: 'top 84%' } }); }, { dependencies: [here], scope: el });
  useGSAP(() => { if (at && matchMedia(MOVE).matches) gsap.fromTo('.prize-box .sum-up > *', { y: 18, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.35, stagger: 0.05, ease: 'power3.out' }); }, { dependencies: [at], scope: el });

  return (
    <section ref={el} id="next" className="upcoming"><div className="slab" data-deep>
      <Lines v={[53, 94]} />
      <header><h2><span><i>Up next,</i></span> <span><i>and what</i></span> <span><i>you win</i></span></h2><p>{rows.some(r => r.c.fee) ? 'The evening cups are free. Some events take coins you have won here.' : 'Every one is free to enter.'} The prize is set before anybody plays. Look around as long as you like. You only sign in to play.</p></header>
      <div className="next-up">
        <ol className="slate" aria-busy={!now}>{rows.map((r, i) => <li key={r.c.id} className={i === Math.min(at, rows.length - 1) ? 'on' : ''}><a href={r.href} onClick={go(r)} onPointerEnter={e => { if (e.pointerType === 'mouse') setAt(i); }} onFocus={() => setAt(i)}>
          <b>{r.name}</b><span className="plays">{r.what}</span><span className="starts">{r.when}</span><strong>{r.c.size > 1 ? `${prizeOf(r.c)} each` : prizeOf(r.c)}</strong></a></li>)}
          {now === null && <li className="none">We cannot reach the list right now. Try again in a moment.</li>}</ol>
        <div className="prize-hold">{on && <a className="prize-box" href={on.href} onClick={go(on)} style={{ background: arena(on.c).ground }} tabIndex={-1} aria-hidden="true">
          {rows.map((r, i) => { const a = arena(r.c); return <span key={r.c.id} className={r === on ? 'ground on' : 'ground'} style={{ ['--at' as string]: a.at, background: a.ground }}>{(i < 1 || r === on || i === at + 1) && a.layers.map(l => <img key={l} {...wide(`${a.art}-${l}`)} width={1344} height={756} alt="" loading="lazy" decoding="async" />)}</span>; })}
          <span className="falling"><i className="coin" /><i className="coin" /><i className="coin" /></span>
          <span className="sum-up"><small>{on.c.size > 1 ? 'Each winner gets' : 'The winner gets'}</small><b className={on.c.gift ? 'gadget' : ''}>{on.c.gift ? prizeOf(on.c) : prizeOf(on.c).replace(/ coins$/, '')}</b>{!on.c.gift && <small>coins</small>}</span>
          <span className="cut">{on.c.event ? 'See the event' : 'Enter for free'}</span></a>}</div>
      </div>
      <p className="rest-of"><a className="cut" href="/events">See every event and cup</a></p>
      <Cuts /></div>
    </section>
  );
}
