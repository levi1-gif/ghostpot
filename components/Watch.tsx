'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { pace } from '../lib/pace';
import { calm, roll } from '../lib/cinema';
import { gsap, useGSAP, MOVE } from '../lib/motion';
import { FIGHTERS, GAMES, PLACES, ROUNDS, SCENE_OF, TRAILER, TRAILER_LOOP, dayIn, gameName, sides } from '../lib/data';
import { BACKS, EYES, fromCode, ownLook } from '../lib/look';
import { api, clock, me, pick, startsAt } from '../lib/me';
import { pageFor } from '../lib/names';
import { frameOf, pageOf } from '../lib/stream';
import type { Face, Show, WatchView } from '../lib/views';
import { Mask } from './Eyes';
import Ghost from './Ghost';
import Live from './Live';
import { whenOf } from './Nights';
import Portrait from './Portrait';
import Scene from './Scene';
import Talk from './Talk';

const Named = ({ p, team }: { p: Face; team: boolean }) => (p.practice || team ? p.name : <a href={pageFor(p.name)}>{p.name}</a>);
const face = (code: string) => fromCode(code) ?? ownLook(0);
const showing = (s: Show) => (s.both ? 'both screens' : `shown by ${s[s.from].name}`);
const what = (s: Show) => `${gameName(s.game, s.title)}, ${s.teams ? `${s.teams[0]}v${s.teams[1]}` : s.friend ? 'a friend match' : ROUNDS[s.round].toLowerCase()}`;

// What is on the big screen while nobody is live: the trailer, small and silent until it is pressed, then from the start with sound.
function Trailer() {
  const quiet = useRef<HTMLVideoElement>(null), full = useRef<HTMLVideoElement>(null), [on, setOn] = useState(false);
  useEffect(() => { if (on || calm()) quiet.current?.pause(); else quiet.current?.play().catch(() => {}); }, [on]);
  const done = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); setOn(false); };
  return <>
    <video ref={full} className="full" src={TRAILER} preload="none" playsInline controls={on} onEnded={done} tabIndex={on ? 0 : -1} aria-hidden={!on} aria-label="The GhostCup trailer" />
    <video ref={quiet} src={TRAILER_LOOP || TRAILER} poster="/art/film@2x.webp" preload="none" muted loop playsInline aria-hidden="true" tabIndex={-1} style={{ visibility: on ? 'hidden' : 'visible' }} />
    {!on && <button className="press" type="button" onClick={() => { setOn(true); roll(full.current!); }}><span className="cut"><svg viewBox="0 0 12 14" width="12" height="14" aria-hidden="true"><path d="M0 0l12 7-12 7z" /></svg>Play with sound</span></button>}
  </>;
}

// A cinema in the arena. The two players look over the edge of the screen, and nothing from YouTube or Twitch loads until somebody presses play.
export default function Watch() {
  const el = useRef<HTMLElement>(null), who = me.use(), { name, fx, alt } = SCENE_OF['/watch'];
  const [now, setNow] = useState<WatchView | null | undefined>(undefined), [picked, setPicked] = useState(''), [on, setOn] = useState(''), [small, setSmall] = useState(false), [host, setHost] = useState('');
  const refresh = useCallback(() => api<WatchView>('watch').then(w => { setNow(w); return w; }, () => { setNow(n => n ?? null); return null; }), []);
  useEffect(() => {
    setHost(location.hostname);
    const stop = pace(refresh, 10000, 40000), m = matchMedia('(max-width: 480px), (max-height: 500px)'), size = () => setSmall(m.matches);
    size(); m.addEventListener('change', size);
    return () => { stop(); m.removeEventListener('change', size); };
  }, [refresh]);

  const shows = now?.shows ?? [], show = shows.find(s => s.id === picked) ?? shows[0] ?? null, rest = shows.filter(s => s !== show), known = now !== undefined;
  const a = show ? face(show.a.look) : ownLook(5), b = show ? face(show.b.look) : ownLook(2), playing = !!show && on === show.id;
  const tonight = (now?.cups ?? []).filter(c => c.day === 0), champions = now?.champions ?? [], events = (now?.events ?? []).filter(e => e.status === 'open' || e.status === 'playing').slice(0, 5);
  // Twitch does not play in a window this small, so a phone goes to the channel itself
  const away = !!show && show.stream.site === 'twitch' && small;
  const put = (id: string) => { setPicked(id); setOn(id); scrollTo({ top: 0, behavior: matchMedia(MOVE).matches ? 'smooth' : 'instant' }); };

  useGSAP(() => {
    if (!matchMedia(MOVE).matches) return;
    gsap.from('.back .words i', { yPercent: 120, duration: 0.9, ease: 'expo.out', delay: 0.15 });
    gsap.from('.cinema .bill', { y: 120, autoAlpha: 0, scale: 0.94, duration: 0.9, ease: 'expo.out', delay: 0.2 });
  }, { scope: el });
  // the two players climb up behind the screen
  useGSAP(() => {
    if (!known || !matchMedia(MOVE).matches) return;
    gsap.timeline({ delay: 0.45 }).from('.peer.one', { xPercent: 90, rotation: 22, duration: 0.6, ease: 'back.out(1.7)' }, 0).from('.peer.two', { xPercent: -90, rotation: -22, duration: 0.6, ease: 'back.out(1.7)' }, 0.12);
    gsap.from('.idle .versus', { scale: 3, autoAlpha: 0, duration: 0.4, ease: 'power4.in', delay: 0.5 });
  }, { dependencies: [show?.id, known], scope: el, revertOnUpdate: true });
  useGSAP(() => {
    if (!known || !matchMedia(MOVE).matches) return;
    gsap.utils.toArray<HTMLElement>('.bay').forEach(s => { gsap.from(s.querySelectorAll('h2, .pop'), { y: 60, autoAlpha: 0, duration: 0.7, stagger: 0.07, ease: 'power3.out', scrollTrigger: { trigger: s, start: 'top 78%' } }); });
  }, { dependencies: [known], scope: el });

  return (
    <main ref={el} className="app watch arena-ground">
      <div className="back"><Scene name={name} fx={fx} alt={alt} now words={<h1><span><i>Watch</i></span></h1>} /></div>

      <section className={`cinema ${show ? 'talks' : ''}`} aria-label="The big screen">
        <div className="bill">
          <div className="peer one" aria-hidden="true"><Mask finish={FIGHTERS[a.mask].mask} eye={EYES[a.eye].c} mood={show?.winner === 'b' ? 'lost' : 'angry'} /></div>
          <div className="peer two" aria-hidden="true"><Mask finish={FIGHTERS[b.mask].mask} eye={EYES[b.eye].c} mood={show?.winner === 'a' ? 'lost' : 'angry'} /></div>
          <div className="screen">
            {playing && show.stream.site === 'ghostcup' ? <Live key={show.match} match={show.match} names={{ a: show.a.name, b: show.b.name }} />
              : playing && !away ? <iframe key={show.id} src={frameOf(show.stream, host)} title={`${show.a.name} against ${show.b.name}`} allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
              : !show && TRAILER ? <Trailer />
              : <div className="idle">
                  <div className="flank" style={{ background: BACKS[a.back].css }}><Portrait look={a} mood="angry" /></div><div className="flank flipped" style={{ background: BACKS[b.back].css }}><Portrait look={b} mood="angry" /></div>
                  <b className="versus" aria-hidden="true">VS</b>
                  {show && (away ? <a className="cut big" href={pageOf(show.stream)} target="_blank" rel="noreferrer">Watch on Twitch</a> : <button className="cut big" type="button" onClick={() => { setPicked(show.id); setOn(show.id); }}>{show.live ? 'Watch live' : 'Watch it again'}</button>)}
                </div>}
          </div>
        </div>
        <div className="caption" aria-live="polite">
          {show ? <><h2><Named p={show.a} team={!!show.teams} /> <span>against</span> <Named p={show.b} team={!!show.teams} /></h2><p>{show.live && <b className="live">Live</b>}{what(show)}, {showing(show)}{show.winner ? `. ${show[show.winner].name} won` : ''}.</p></>
            : known && <><h2>Nobody is live right now</h2><p>This is the trailer. When a player streams their match, it plays on this screen. The next cups start {tonight[0] ? startsAt(tonight[0]) : 'this evening'}.</p></>}
          {known && <p className="stream-it"><a className={show ? 'cut dark' : 'cut'} href="#stream">Stream your own game</a></p>}
        </div>
        {show && <Talk key={show.match} match={show.match} who={who} gifts={now!.gifts && show.live ? [{ key: 'a', name: show.a.name }, { key: 'b', name: show.b.name }] : []} />}
      </section>

      {known && <>
        <section className="bay how" id="stream"><h2>Stream your game here</h2>
          <ol><li className="pop"><b>1</b><p><strong>Start a match.</strong> On the Play screen, enter a cup or invite a friend. Any game works. You need an account to stream.</p></li><li className="pop"><b>2</b><p><strong>Press Go live in the match.</strong> {now?.air ? 'On a computer, share the window your game is in. On a phone or console, go live on YouTube or Twitch and paste the link.' : 'Go live on YouTube or Twitch from your phone or console, and paste the link.'} Use a channel without your real name if you want to keep your mask on.</p></li><li className="pop"><b>3</b><p><strong>People watch you here.</strong> Your game plays on this page until the match is over, and people can talk next to it. A YouTube video stays for a week.</p></li></ol>
          <p className="start-one"><a className="cut big" href="/play" onClick={() => pick.set({ game: pick.get()?.game ?? 0, day: 0, how: 'friend' })}>Start a match to stream</a></p></section>

        {rest.length > 0 && <section className="bay"><h2>Also on</h2><ul className="reel">{rest.map(s => <li key={s.id} className="pop"><button type="button" onClick={() => put(s.id)} style={{ ['--eye' as string]: EYES[face(s[s.from].look).eye].c }}>
          <span className="pairing" aria-hidden="true">{[s.a, s.b].map((p, i) => { const l = face(p.look); return <Mask key={i} className={i ? '' : 'flip'} finish={FIGHTERS[l.mask].mask} eye={EYES[l.eye].c} />; })}</span>
          <b>{s.a.name} <span>against</span> {s.b.name}</b><span className="rec">{what(s)}</span><em className={s.live ? 'live' : ''}>{s.live ? 'Live' : 'Again'}</em></button></li>)}</ul></section>}

        {events.length > 0 && <section className="bay tonight"><h2>Events</h2><ul>{events.map(e => <li key={e.id} className="pop"><a href={`/events?event=${e.id}`}><b>{e.event}</b><span>{gameName(e.game, e.title)}, {sides(e.size)}</span><span>{whenOf(e)}</span></a></li>)}</ul></section>}

        <section className="bay tonight"><h2>On tonight</h2><ul>{tonight.map(c => <li key={c.id} className="pop"><a href="/play" onClick={() => pick.set({ game: c.game, day: 0 })}><b>{GAMES[c.game].name}</b><span>{c.taken} of {PLACES} in</span><span>{startsAt(c)}</span></a></li>)}</ul></section>

        <section className="bay winners"><h2>Last winners</h2>
          <ul>{champions.map((c, i) => { const g = <Ghost look={face(c.look)} name={c.name} sub={`${c.event ?? `${gameName(c.game, c.title)} cup`}, ${clock(c.at).replace(/ at .*/, '')}`} lit={!i} mood="happy" />; return <li key={i} className="pop">{c.team ? g : <a href={pageFor(c.name)}>{g}</a>}</li>; })}
            {champions.length < 5 && <li className="pop empty"><a href="/play"><Ghost look={who?.look ?? ownLook(0)} name="You, next" sub={`Win a cup ${dayIn(0)}`} mood="calm" /></a></li>}
            {Array.from({ length: Math.max(0, 4 - champions.length) }, (_, i) => <li key={`seat ${i}`} className="pop seat"><Ghost name="Nobody yet" sub="This place is open" /></li>)}</ul></section>
      </>}
    </main>
  );
}
