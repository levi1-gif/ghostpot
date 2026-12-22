'use client';
import { useEffect, useRef, useState } from 'react';
import { gsap, useGSAP, travel, MOVE } from '../lib/motion';
import { DAYS, GAMES, PLACES, SCENE_OF, coins, fullness, gameName, onWhat } from '../lib/data';
import { api, cups, hour, me, nameFor, pick, said, useCups, useShelf } from '../lib/me';
import type { CupView, EventView } from '../lib/views';
import { Tag } from './Asks';
import Nights, { Night } from './Nights';
import Scene from './Scene';

const KINDS = ['All events', 'Coins', 'Real prizes'];

// Every event and every evening cup, with its prize. Anybody can look, and only entering asks for an account.
// plain: the same list for browsers that run no scripts, written by the server
export default function Events({ plain }: { plain?: React.ReactNode }) {
  const el = useRef<HTMLElement>(null), box = useRef<HTMLDialogElement>(null), who = me.use(), now = useCups(), { hidden } = useShelf(), { name, fx, alt } = SCENE_OF['/events'];
  const [kind, setKind] = useState(0), [open, setOpen] = useState<EventView | null>(null), [gone, setGone] = useState(''), [wrong, setWrong] = useState(''), [busy, setBusy] = useState(false), [typed, setTyped] = useState<string | null>(null);
  const events = now?.events ?? [], real = events.some(e => e.gift), list = real && kind ? events.filter(e => !!e.gift === (kind === 2)) : events, one = open && (events.find(e => e.id === open.id) ?? open);
  const evenings = DAYS.map((d, day) => ({ d, cups: (now?.cups ?? []).filter(c => c.day === day && !hidden.includes(c.game)).sort((a, b) => a.game - b.game) })).filter(e => e.cups.length), here = !!now;
  const tag = typed ?? (one ? nameFor(who, one.game, one.device) : '');

  // a link to an event opens it, once the list is here
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('event'); if (!id || !now) return;
    history.replaceState(history.state, '', '/events');
    const e = now.events.find(x => x.id === id); if (e) setOpen(e); else setGone('That event is over, or it was called off.');
  }, [now]);

  useGSAP(() => {
    if (!here || !matchMedia(MOVE).matches) return;
    // the title steps back as the list comes up over it
    gsap.to('.back .words', { autoAlpha: 0, ease: 'none', scrollTrigger: { start: 10, end: 130, scrub: true } });
    gsap.from('.bout-of.lead', { y: 60, autoAlpha: 0, duration: 0.8, ease: 'power3.out', clearProps: 'transform,opacity,visibility' });
    gsap.from('.day-of', { y: 70, autoAlpha: 0, duration: 0.8, stagger: 0.1, ease: 'power3.out', clearProps: 'transform,opacity,visibility', scrollTrigger: { trigger: '.cup-days', start: 'top 88%' } });
  }, { dependencies: [here], scope: el });
  useGSAP(() => {
    if (!open) return;
    if (!box.current!.open) box.current!.showModal();
    if (matchMedia(MOVE).matches) gsap.from('.poster h2, .poster .mask, .deal > *', { y: 26, autoAlpha: 0, duration: 0.45, stagger: 0.04, ease: 'power3.out', delay: 0.1 });
  }, { dependencies: [open], scope: box });

  const clear = () => { setOpen(null); setWrong(''); setTyped(null); }, shut = () => { box.current?.close(); clear(); };
  const enter = async () => {
    if (!one || busy) return;
    setBusy(true); setWrong('');
    try { await api(`cups/${one.id}/enter`, { tag, fee: one.fee }); pick.set(null); me.refresh(); cups.refresh(); box.current?.close(); travel('/play'); }
    catch (e) { setWrong(said(e)); cups.refresh(); } finally { setBusy(false); }
  };
  const row = (c: CupView) => <li key={c.id}><a href="/play" onClick={() => pick.set({ game: c.game, day: c.day })}><b>{GAMES[c.game].name}</b><span>{fullness(c)}{onWhat(c.device)}</span><strong>{coins(c.prize)}</strong></a></li>;

  return (
    <main ref={el} className="app join all-events city-ground">
      <div className="back"><Scene name={name} fx={fx} alt={alt} now words={<h1><span><i>Coming</i></span> <span><i>up</i></span></h1>} /></div>
      {real && <div className="chips kinds" role="group" aria-label="Show by prize">{KINDS.map((k, i) => <label key={k}><input type="radio" name="kind" checked={kind === i} onChange={() => setKind(i)} /><span>{k}</span></label>)}</div>}
      {gone && <p className="tell lost-it" role="status">{gone}</p>}
      {list.length > 0 && <Nights list={list} onOpen={setOpen} />}
      {here && <section className={events.length ? 'cup-days' : 'cup-days no-events'} aria-label="Evening cups">
        <header>{events.length > 0 && <h2>Evening cups</h2>}<p>{events.length ? '' : 'No special event is set right now, but these cups are open to everybody. '}Up to {PLACES} players, 1v1, and free to enter. The winner takes the prize next to the game.</p></header>
        <div className="days-of">{evenings.map(e => <div key={e.d} className="day-of"><h3>{e.d}<small>{up(hour(e.cups[0].startsAt).replace(/^.* at /, ''))}</small></h3><ul>{e.cups.map(row)}</ul></div>)}</div>
        <p className="after-all">Coins are what you win here. You can use them to enter some events. Nobody can buy them, and nobody can withdraw them.</p>
      </section>}
      {now === null && <p className="tell lost-it" role="alert">We cannot reach the list right now. Try again in a moment.</p>}
      {plain}
      <dialog ref={box} className="facing" aria-label={one?.event ?? 'Event'} onClose={clear} onClick={e => e.target === box.current && shut()}>
        {one && <Night e={one} who={who ?? null} busy={busy} wrong={wrong} onEnter={enter} onShut={shut} tag={<form id="take" onSubmit={x => { x.preventDefault(); enter(); }}><Tag game={gameName(one.game, one.title)} on={one.device} value={tag} onValue={setTyped} /></form>} />}
      </dialog>
    </main>
  );
}
const up = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
