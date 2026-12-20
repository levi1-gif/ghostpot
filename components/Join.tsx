'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { gsap, useGSAP, travel, MOVE } from '../lib/motion';
import { DAYS, FIGHTERS, GAMES, PLACES, RANKS, SCENE_OF, TEAM, coins, dayIn, gameName, ruleOf } from '../lib/data';
import { EYES, fromCode, ownLook } from '../lib/look';
import { api, clock, cups, dare, me, next, pick, said, startsAt, useCups, useShelf, type Me } from '../lib/me';
import { pageFor } from '../lib/names';
import type { DoorView, EventView, InviteView, WaitingRow } from '../lib/views';
import { Tag } from './Asks';
import Ghost from './Ghost';
import Nights, { Night } from './Nights';
import Portrait from './Portrait';
import Scene from './Scene';
import { people } from './Squad';

type Bot = { name: string; look: string; game: number };
type Open = { at: WaitingRow } | { event: EventView } | { invite: InviteView; code: string } | { door: DoorView; code: string } | { bot: Bot };

// The practice ghosts stand at the back, ready for a practice cup at any time. People stand in front of them, and the fuller their cup, the closer they are.
const BOTS: Bot[] = [0, 1, 2, 3, 4, 5, 6].map(i => ({ ...RANKS[i], game: i % GAMES.length }));
const NEAR = 10;   // from this many places taken, somebody stands in the front line
const face = (code: string) => fromCode(code) ?? ownLook(0);

// People who already have a place in a cup, standing in the city at night. Pick one, look them in the eye, join their cup.
export default function Join() {
  const who = me.use(), router = useRouter(), { name, fx, alt } = SCENE_OF['/join'], [title, setTitle] = useState(['Who is', 'waiting']);
  useEffect(() => { if (who === null) { next.set(location.pathname + location.search); router.replace('/enter'); } }, [who, router]);
  return (
    <main className="app join night-ground">
      <div className="back"><Scene name={name} fx={fx} alt={alt} now words={<h1 key={title[0]}><span><i>{title[0]}</i></span> <span><i>{title[1]}</i></span></h1>} /></div>
      {who && <Room who={who} onTitle={setTitle} />}
    </main>
  );
}

function Room({ who, onTitle }: { who: Me; onTitle: (t: string[]) => void }) {
  const el = useRef<HTMLDivElement>(null), box = useRef<HTMLDialogElement>(null), now = useCups(), shelf = useShelf(), events = now?.events ?? [], some = events.length > 0, first = events[0]?.status;
  const [game, setGame] = useState(-1), [near, setNear] = useState(''), [open, setOpen] = useState<Open | null>(null), [wrong, setWrong] = useState(''), [busy, setBusy] = useState(false), [gone, setGone] = useState('');
  const [typed, setTyped] = useState<string | null>(null), list = (now?.waiting ?? []).filter(w => game < 0 || w.game === game), here = now !== undefined;
  const shown = GAMES.map((g, i) => ({ name: g.name, i })).filter(g => !shelf.hidden.includes(g.i));
  const bots = BOTS.filter(b => !shelf.hidden.includes(b.game)).map((b, i) => ({ ...b, game: game < 0 ? b.game : game, i })).slice(0, list.length > 4 ? 4 : 7), lines: (WaitingRow | Bot)[][] = [bots.slice(0, 4), bots.slice(4), list.filter(w => w.taken < NEAR), list.filter(w => w.taken >= NEAR)];
  const playing = open && ('event' in open ? open.event.game : 'invite' in open ? open.invite.game : 'door' in open ? open.door.game : 'at' in open ? open.at.game : open.bot.game), tag = typed ?? (playing === null ? '' : who.tags[playing] ?? '');

  // a link to an event opens it, once the list is here
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('event'); if (!id || !now) return;
    history.replaceState(history.state, '', '/join');
    const e = now.events.find(x => x.id === id); if (e) setOpen({ event: e }); else setGone('That event is over, or it was called off.');
  }, [now]);

  // a friend's invite link opens straight on their challenge, and a team's link on the team
  useEffect(() => {
    const asked = new URLSearchParams(location.search), code = asked.get('invite'), team = asked.get('team'); if (!code && !team) return;
    history.replaceState(history.state, '', '/join');
    if (team) return void api<DoorView>(`teams/door/${encodeURIComponent(team)}`).then(door => { if (door.mine) { pick.set({ game: 0, day: 0, how: 'team' }); travel('/play'); } else setOpen({ door, code: team }); }, e => setGone(said(e)));
    api<InviteView>(`friendlies/${encodeURIComponent(code!)}`).then(invite => {
      if (invite.mine) setGone('That is your own invite. Send the link to a friend.');
      else if (!invite.open) setGone('That match already has two players.');
      else setOpen({ invite, code: code! });
    }, e => setGone(said(e)));
  }, []);

  useGSAP(() => {
    if (!here || !matchMedia(MOVE).matches) return;
    gsap.from('.person', { yPercent: 45, autoAlpha: 0, duration: 0.8, stagger: 0.07, ease: 'back.out(1.3)', delay: 0.1 });
    // on a phone the crowd walks over the title, so it steps back
    if (innerWidth < 600 && !some) gsap.to(document.querySelector('.join h1'), { autoAlpha: 0, ease: 'none', scrollTrigger: { start: 20, end: 130, scrub: true } });
    // the closer a line stands, the more it moves
    gsap.utils.toArray<HTMLElement>('.line').forEach((l, i) => { if (i) gsap.from(l, { y: i * 70, ease: 'none', scrollTrigger: { trigger: l, start: 'top bottom', end: 'clamp(top 45%)', scrub: 0.4 } }); });
  }, { dependencies: [game, here], scope: el, revertOnUpdate: true });

  // The events stand in front of the crowd. The title steps back while they go past, and comes back as "Who is waiting" when the crowd is there
  useEffect(() => {
    if (!some) return onTitle(['Who is', 'waiting']);
    const see = () => {
      const top = el.current!.getBoundingClientRect().top, here = top < innerHeight * 0.1, h = document.querySelector<HTMLElement>('.join h1')!, small = innerWidth < 600;
      onTitle(here && !small ? ['Who is', 'waiting'] : first === 'playing' ? ['On', 'now'] : first === 'won' ? ['Last', 'event'] : ['Coming', 'up']);
      h.parentElement!.style.opacity = String(here && !small ? 1 : Math.max(0, 1 - Math.max(0, scrollY - 10) / 90));
    };
    see(); addEventListener('scroll', see, { passive: true }); addEventListener('resize', see);
    return () => { removeEventListener('scroll', see); removeEventListener('resize', see); const h = document.querySelector<HTMLElement>('.join h1'); if (h) h.parentElement!.style.opacity = ''; };
  }, [some, first, onTitle]);

  useGSAP(() => {
    if (!open) return;
    if (!box.current!.open) box.current!.showModal();
    if (!matchMedia(MOVE).matches) return;
    if ('event' in open) return void gsap.from('.poster h2, .poster .mask, .deal > *', { y: 26, autoAlpha: 0, duration: 0.45, stagger: 0.04, ease: 'power3.out', delay: 0.1 });
    gsap.timeline().from('.duo .mine', { xPercent: -130, rotation: -14, duration: 0.6, ease: 'power4.out' }, 0.05).from('.duo .theirs', { xPercent: 130, rotation: 14, duration: 0.6, ease: 'power4.out' }, 0.05)
      .fromTo('.duo .versus', { scale: 3, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.35, ease: 'power4.in' }, 0.35).from('.deal > *', { y: 26, autoAlpha: 0, duration: 0.45, stagger: 0.06, ease: 'power3.out' }, 0.45);
  }, { dependencies: [open], scope: box });

  const shut = () => { box.current?.close(); setOpen(null); setWrong(''); setTyped(null); };
  const take = async () => {
    if (!open || busy) return;
    setBusy(true); setWrong('');
    try {
      if ('door' in open) {
        // without a team of the right size they get one ready first, and the link waits for them there
        if (go) await api(`teams/door/${open.code}`, { tag }); else dare.set(open.code);
        box.current?.close(); me.refresh(); pick.set({ game: open.door.game, title: open.door.title ?? undefined, day: 0, how: 'team' }); return travel('/play');
      }
      if ('invite' in open) await api(`friendlies/${open.code}`, { tag }); else if ('bot' in open) await api('cups/practice', { game: open.bot.game }); else await api(`cups/${'event' in open ? open.event.id : open.at.cup}/enter`, { tag });
      pick.set(null); me.refresh(); cups.refresh(); box.current?.close(); travel('/play');
    } catch (e) { setWrong(said(e)); cups.refresh(); } finally { setBusy(false); }
  };
  const door = open && 'door' in open ? open.door : null, joins = door?.kind === 'join', sameGame = !!door?.yours && door.yours.game === door.game && (door.yours.title ?? '').toLowerCase() === (door.title ?? '').toLowerCase();
  // can this link do its work right now, with one press
  const go = !!door && door.open && (joins ? !door.yours : !!door.yours?.captain && sameGame && door.yours.size === door.against), plays = gameName(playing ?? 0, open && ('invite' in open ? open.invite.title : door?.title));
  const them = open && !('event' in open) && ('door' in open ? { ...open.door.captain, sub: `Captain of ${open.door.team}` } : 'invite' in open ? { ...open.invite.from, sub: 'Invited you' } : 'bot' in open ? { ...open.bot, sub: 'Practice ghost' } : { ...open.at, sub: `${open.at.won} won, ${open.at.lost} lost` });
  const cup = open && 'at' in open ? now?.cups.find(c => c.id === open.at.cup) : null;

  return (<>
    {some && <Nights list={events} onOpen={e => setOpen({ event: e })} />}
    <div ref={el} className={some ? 'room after' : 'room'}>
      {some && <h2>Who is waiting</h2>}
      <div className="side">
        <div className="chips picks" role="group" aria-label="Show one game">
          {[{ name: 'All games', i: -1 }, ...shown].map(g => <label key={g.name}><input type="radio" name="only" checked={game === g.i} onChange={() => setGame(g.i)} /><span>{g.name}</span></label>)}
        </div>
        {gone ? <p className="fine" role="status">{gone}</p> : <p className="fine">{!here ? '' : list.length ? 'The people at the front have a place in a cup. The closer they stand, the fuller it is.' : 'Nobody is in a cup right now.'} The practice ghosts at the back play any time, just to learn.</p>}
      </div>
      <div className="street" onPointerLeave={() => setNear('')}>
        {here && lines.map((l, n) => (l.length || n === 3) && <ul key={n} className={`line l${n}`}>
          {l.map(w => {
            const look = face(w.look), real = 'cup' in w, id = `${w.name} ${real ? w.cup : ''}`;
            return (
              <li key={id} className="person" style={{ ['--eye' as string]: EYES[look.eye].c ?? FIGHTERS[0].eye }}>
                <button type="button" onClick={() => setOpen(real ? { at: w } : { bot: w })} onPointerEnter={() => setNear(id)} onFocus={() => setNear(id)} onBlur={() => setNear('')}>
                  <Portrait look={look} mood={near === id ? 'angry' : 'calm'} />
                  <span className="bib"><b>{w.name}</b><span className={real ? 'rec' : 'rec bot'}>{real ? `${w.won} won, ${w.lost} lost` : 'Practice ghost'}</span><span className="want"><span>{GAMES[w.game].name}, {real ? dayIn(w.day) : 'any time'}</span>{real && <strong>{w.taken} of {PLACES}</strong>}</span></span>
                </button>
              </li>
            );
          })}
          {n === 3 && <li className="person spot"><a href="/play" onClick={() => pick.set({ game: game < 0 ? shown[0]?.i ?? 0 : game, day: 0 })}><Portrait look={who.look} mood="calm" /><span className="bib"><b>{list.length ? 'Take a place' : 'Be the first one in'}</b><span>This spot is yours. Enter a cup.</span></span></a></li>}
        </ul>)}
      </div>

      <dialog ref={box} className="facing" aria-label={open && 'event' in open ? open.event.event : door ? (joins ? 'Join this team' : 'Play this team') : open && 'invite' in open ? 'Join this match' : 'Join this cup'} onClose={() => { setOpen(null); setWrong(''); setTyped(null); }} onClick={e => e.target === box.current && shut()}>
        {open && 'event' in open && <Night e={events.find(x => x.id === open.event.id) ?? open.event} who={who} busy={busy} wrong={wrong} onEnter={take} onShut={shut} tag={<form id="take" onSubmit={x => { x.preventDefault(); take(); }}><Tag game={gameName(open.event.game, open.event.title)} value={tag} onValue={setTyped} /></form>} />}
        {open && them && <div className="sheet">
          <div className="duo"><Ghost className="mine" look={who.look} name={who.name} sub="You" lit mood="angry" /><b className="versus" aria-hidden="true">{joins ? '+' : 'VS'}</b><Ghost className="theirs" look={face(them.look)} name={them.name} sub={them.sub} lit mood="angry" /></div>
          <div className="deal">
            {door ? (joins ? <><h2>{door.team} wants you</h2><p>{them.name} is the captain. They play {plays}, and {door.size} of {TEAM} places are taken. Team matches are free.</p>
                {door.yours ? <p className="tell">You are already in {door.yours.name}. Leave that team on the Play screen first, then open this link again.</p> : !door.open && <p className="tell">This team is full.</p>}</>
              : <><h2>{door.team} wants a match</h2><p>{plays}, {door.size} against {door.against}. {ruleOf(door.game, true, door.title, shelf.added)} It is free, and the captains say who won.</p>
                {!go && <p className="tell">{!door.open ? 'They are playing right now. Try again when they are done.' : !door.yours ? `You need ${door.against === 1 ? 'a team, and a team of one is fine' : `a team of ${door.against}`}. Make yours first, and we keep this match ready for you.` : !sameGame ? `Your team plays ${gameName(door.yours.game, door.yours.title)}, so this is not a match for you.` : !door.yours.captain ? 'Only your captain can say yes. Send them this link.' : `They want to play ${people(door.against)}, and you are ${door.yours.size}. Change that on the Play screen, and the match is waiting there.`}</p>}</>)
              : 'invite' in open ? <><h2>{them.name} wants {plays}</h2><p>{open.invite.playAt ? `You would play ${clock(open.invite.playAt)}. ` : ''}{ruleOf(open.invite.game, false, open.invite.title, shelf.added)} This is a free match between the two of you, so there is no prize.</p></>
              : 'bot' in open ? <><h2>Practise {GAMES[open.bot.game].name}</h2><p>A whole cup against {open.bot.name} and 18 other practice ghosts, starting now. It costs nothing, pays nothing and does not count on the leaderboard.</p><p>Nobody is behind them, so there is no game to play. You say how each match ended and see how a cup works.</p></>
              : 'at' in open && <><h2>{them.name} is in the {GAMES[open.at.game].name} cup</h2><p>{open.at.taken} of {PLACES} places are taken. It starts when it is full, or {cup ? startsAt(cup) : DAYS[open.at.day]}. It is free to enter, and the winner gets {coins(cup?.prize ?? shelf.prize)}.</p><p>The draw decides who you meet, so you may not play {them.name}.</p></>}
            {!('bot' in open) && (!door || (joins && go)) && <form id="take" onSubmit={e => { e.preventDefault(); take(); }}><Tag game={plays} team={!!door} value={tag} onValue={setTyped} /></form>}
            {wrong && <p className="wrong" role="alert">{wrong}</p>}
            <div className="acts">{door ? (go ? <button className="cut" type={joins ? 'submit' : 'button'} form={joins ? 'take' : undefined} disabled={busy} onClick={joins ? undefined : take}>{joins ? 'Join the team' : 'Play them now'}</button> : door.open && (joins ? <a className="cut" href="/play">Go to your team</a> : (!door.yours || (door.yours.captain && sameGame)) && <button className="cut" type="button" onClick={take}>{door.yours ? 'Go to your team' : 'Make your team'}</button>)) : 'bot' in open ? <button className="cut" type="button" disabled={busy} onClick={take}>Start practising</button> : <button className="cut" type="submit" form="take" disabled={busy}>{'invite' in open ? 'Play for free' : 'Enter for free'}</button>}{!('bot' in open) && <a className="plain" href={pageFor(them.name)}>See their page</a>}<button className="plain" type="button" onClick={shut}>Not this one</button></div>
          </div>
        </div>}
      </dialog>
    </div>
  </>);
}
