'use client';
import { useEffect, useRef, useState } from 'react';
import { pace } from '../lib/pace';
import { gsap, useGSAP, MOVE } from '../lib/motion';
import { FIGHTERS, ROUNDS, HERE_MINUTES, SCENE_OF, coins, playsOn, sides } from '../lib/data';
import { EYES, fromCode, ownLook } from '../lib/look';
import { api, clock, cups, hour, pick, startsAt } from '../lib/me';
import { pageFor } from '../lib/names';
import type { DrawMatch, DrawSide, DrawView } from '../lib/views';
import { Mask } from './Eyes';
import Ghost from './Ghost';
import { prizeOf } from './Nights';
import Scene from './Scene';
import { cupName } from './Ticket';

const face = (s: DrawSide) => fromCode(s.look) ?? ownLook(0);
const eyeOf = (s: DrawSide | null) => (s && !s.practice ? EYES[face(s).eye].c : '#6b6270');
const empty = (s: DrawSide | null) => !!s?.practice;

// One cup for anybody to look at. Before it starts: everybody who is in. After that: who plays who, one round at a time, and who they meet next.
export default function Draw({ first }: { first: DrawView }) {
  const el = useRef<HTMLElement>(null), [v, setV] = useState(first), [round, setRound] = useState<number | null>(null), { name, fx, alt } = SCENE_OF['/cup'], [here, setHere] = useState(false), c = v.cup, over = c.status === 'won' || c.status === 'off';
  useEffect(() => setHere(true), []);   // times are in the visitor's own clock, which only their browser knows
  useEffect(() => {
    if (over) return;
    return pace(() => api<DrawView>(`cups/${c.id}`).then(d => { setV(d); return d; }, () => null), 8000, 30000);
  }, [c.id, over]);

  // where the two sides of a match come from. Only when a cup began with four matches, as they did before December 2026, does a winner go straight across
  const at = (r: number, s: number) => v.matches.find(m => m.round === r && m.slot === s), few = v.matches.filter(m => m.round === 0).length === 4, done = (m: DrawMatch) => m.state === 'over' || m.state === 'none';
  // it was played to the end, but in the final nobody was left to win it
  const nobody = c.status === 'off' && v.matches.at(-1)?.state === 'none';
  const before = (m: DrawMatch, side: 'a' | 'b') => (few && m.round === 1 ? (side === 'a' ? at(0, m.slot) : undefined) : at(m.round - 1, m.slot * 2 + (side === 'b' ? 1 : 0)));
  // a match nobody real can reach is not worth showing
  const real = (m: DrawMatch): boolean => (['a', 'b'] as const).some(k => { const s = m[k]; if (s) return !s.practice; const b = before(m, k); return !!b && real(b); });
  const shows = v.matches.filter(real), rounds = [...new Set(shows.map(m => m.round))], now = shows.find(m => !done(m))?.round ?? ROUNDS.length - 1, on = round ?? now;
  // two neighbours stand together, because their winners meet
  const list = shows.filter(m => m.round === on), pairs = new Map<number, DrawMatch[]>();
  for (const m of list) { const k = few && on === 0 ? m.slot : m.slot >> 1; pairs.set(k, [...(pairs.get(k) ?? []), m]); }
  const last = on === ROUNDS.length - 1;

  const mine = shows.filter(m => m.a?.you || m.b?.you), yours = mine.find(m => !done(m)) ?? mine.at(-1), me = yours?.a?.you ? 'a' : 'b', foe = yours?.[me === 'a' ? 'b' : 'a'] ?? null, theirs = yours && !foe ? before(yours, me === 'a' ? 'b' : 'a') : undefined, we = c.size > 1 ? 'Your team' : 'You';
  const names = (m: DrawMatch | undefined) => (m ? [m.a, m.b].filter(s => s && !s.practice).map(s => s!.name).join(' or ') : '');
  const say = !yours ? '' : v.winner?.you ? `${we} won it.` : c.status === 'off' && !nobody ? '' : done(yours) ? `${we} went out in the ${ROUNDS[yours.round].toLowerCase()}.` : foe ? `${we} ${c.size > 1 ? 'plays' : 'play'} ${foe.name} in the ${ROUNDS[yours.round].toLowerCase()}.` : `${we} ${c.size > 1 ? 'is' : 'are'} in the ${ROUNDS[yours.round].toLowerCase()}. Next: ${names(theirs) || 'whoever wins the other match'}.`;

  useGSAP(() => {
    if (!matchMedia(MOVE).matches) return;
    gsap.from('.back .words i', { yPercent: 120, duration: 0.9, stagger: 0.08, ease: 'expo.out', delay: 0.15 });
    gsap.from('.draw-top > *', { y: 40, autoAlpha: 0, duration: 0.7, stagger: 0.07, ease: 'power3.out', delay: 0.2, clearProps: 'transform,opacity,visibility' });
    gsap.to('.back .words', { autoAlpha: 0, ease: 'none', scrollTrigger: { start: 4, end: 60, scrub: true } });
  }, { scope: el });
  useGSAP(() => {
    if (!matchMedia(MOVE).matches) return;
    // the two sides of every match come in from their own side and meet
    gsap.from('.tie-side.s-a', { xPercent: -40, autoAlpha: 0, duration: 0.6, stagger: 0.05, ease: 'power3.out', clearProps: 'transform,opacity,visibility' });
    gsap.from('.tie-side.s-b', { xPercent: 40, autoAlpha: 0, duration: 0.6, stagger: 0.05, ease: 'power3.out', clearProps: 'transform,opacity,visibility' });
    gsap.from('.entrants > *', { y: 50, autoAlpha: 0, duration: 0.6, stagger: 0.04, ease: 'power3.out', clearProps: 'transform,opacity,visibility' });
  }, { dependencies: [on, c.status], scope: el });

  const side = (m: DrawMatch, k: 'a' | 'b') => {
    const s = m[k], lost = m.state === 'none' || (m.state === 'over' && m.won !== k), won = m.state === 'over' && m.won === k, from = !s && !done(m) ? names(before(m, k)) : '', l = s && !s.practice ? face(s) : null;
    const body = <>{l ? <Mask finish={FIGHTERS[l.mask].mask} eye={EYES[l.eye].c} mood={won ? 'happy' : lost ? 'lost' : m.state === 'on' ? 'angry' : 'calm'} className={k === 'a' ? 'flip' : ''} /> : <i className="no-face" />}<b>{empty(s) || (!s && done(m)) ? 'Empty place' : s ? s.name : from || 'Not known yet'}</b>{s?.you ? <small>{c.size > 1 ? 'Your team' : 'You'}</small> : null}</>;
    const cls = `tie-side s-${k}${lost ? ' lost' : ''}${won ? ' won' : ''}`;
    return s?.page ? <a className={cls} href={pageFor(s.name)}>{body}</a> : <div className={cls}>{body}</div>;
  };
  const how = (m: DrawMatch) => (m.state === 'over' ? (m.walk ? `${m[m.won!]!.name} goes straight through` : last ? `${m[m.won!]!.name} won the cup` : `${m[m.won!]!.name} went through`) : m.state === 'none' ? (last ? 'Nobody won the cup' : 'Neither of them went through') : m.state === 'off' ? 'Called off' : m.state === 'judged' ? 'With the referee' : m.state === 'waits' ? 'Waiting for the match before' : here && m.from && new Date(m.from).getTime() > Date.now() ? `Starts ${hour(m.from)}` : 'Being played now');
  // open places stand in the row as well, as dark seats with only eyes, so the last row is never half empty
  const left = c.places - c.taken, seats = Math.min(c.places, Math.ceil(Math.max(c.taken, 1) / 8) * 8) - v.in.length, enter = c.event ? `/events?event=${c.id}` : '/play';

  return (
    <main ref={el} className="app join all-events the-draw night-ground">
      <div className="back"><Scene name={name} fx={fx} alt={alt} now words={<h1><span><i>Who plays</i></span> <span><i>who</i></span></h1>} /></div>
      <section className="draw-top">
        <h2>{cupName(c)}</h2>
        <dl className="facts-of">{([['Game', `${playsOn(c)}, ${sides(c.size)}`], c.status === 'won' && v.winner ? ['Winner', v.winner.name] : ['Starts', c.status === 'playing' ? 'On now' : nobody ? 'Over, nobody won' : c.status === 'off' ? 'Called off' : !here ? '' : c.event ? clock(c.startsAt) : startsAt(c)], [c.size > 1 ? 'Each winner gets' : 'Winner gets', prizeOf(c)], ['In', `${c.taken} of ${c.places}`]] as [string, string][]).map(([k, x]) => <span key={k}><small>{k}</small><b>{x}</b></span>)}</dl>
        {say && <p className="your-tie"><b>{say}</b>{!done(yours!) && c.status === 'playing' && <a href="/play">Go to your match</a>}</p>}
      </section>

      {c.status === 'open' ? <section className="entry" aria-label="Who is in">
        <p>{c.taken ? `The draw is made when the cup starts. It is random, so nobody picks who they get. Everybody in it has to press I’m here on the Play screen in the last ${HERE_MINUTES} minutes, or they are left out.` : 'Nobody is in yet. The draw is made when the cup starts, and then you see every match here.'}</p>
        <ul className="entrants">{v.in.map((s, i) => <li key={i}>{s.page ? <a href={pageFor(s.name)}><Ghost look={face(s)} name={s.name} sub={s.you ? 'You' : undefined} lit={s.you} /></a> : <Ghost look={face(s)} name={s.name} sub={s.you ? 'Your team' : undefined} lit={s.you} />}</li>)}{Array.from({ length: Math.max(0, seats) }, (_, i) => <li key={`open ${i}`} aria-hidden="true"><Ghost name="Open" /></li>)}</ul>
        <div className="acts">{v.yours ? <a className="cut" href="/play">Go to the Play screen</a> : left > 0 && <a className="cut" href={enter} onClick={() => { if (!c.event) pick.set({ game: c.game, day: c.day }); }}>{c.fee ? `Enter for ${coins(c.fee)}` : 'Enter for free'}</a>}<p>{left > 0 ? `${left} ${left === 1 ? 'place is' : 'places are'} still open.` : 'Every place is taken.'}</p></div>
      </section>
      : shows.length > 0 ? <section className="entry" aria-label="The matches">
        {rounds.length > 1 && <div className="chips rounds" role="group" aria-label="Round">{rounds.map(r => <label key={r}><input type="radio" name="round" checked={on === r} onChange={() => setRound(r)} /><span>{ROUNDS[r]}</span></label>)}</div>}
        <ul className={last ? 'braces final' : 'braces'} key={on}>{[...pairs].map(([k, ms]) => { const waits = few && on === 0 ? at(1, k)?.b : null; return <li key={k} className="brace">
          {ms.map(m => <div key={m.id} className={`tie t-${m.state}${m.a?.you || m.b?.you ? ' own' : ''}`} style={{ ['--a' as string]: eyeOf(m.a), ['--b' as string]: eyeOf(m.b) }}><div className="tie-two">{side(m, 'a')}<i className="tie-vs">VS</i>{side(m, 'b')}</div><p className="tie-say">{how(m)}{m.live && <a href="/watch">Watch it live</a>}</p></div>)}
          {!last && <p className="onward">{few && on === 0 ? (waits && !waits.practice ? `The winner meets ${waits.name}` : 'The winner goes on') : ms.length > 1 ? 'The two winners meet' : 'The winner goes on'} in the {ROUNDS[on + 1].toLowerCase()}</p>}</li>; })}</ul>
        <p className="after-all">The draw is random. Only the two players of a match see each other&rsquo;s game name.</p>
      </section>
      : <section className="entry"><p>{c.status === 'off' ? 'This event was called off before anybody played, so nobody won it.' : 'Nobody is in this cup.'}</p><div className="acts"><a className="cut" href="/events" onClick={() => cups.refresh()}>See what is coming up</a></div></section>}
    </main>
  );
}
