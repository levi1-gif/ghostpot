'use client';
import { useEffect, useRef, useState } from 'react';
import { gsap, useGSAP, MOVE } from '../lib/motion';
import { wide } from '../lib/art';
import { ARENAS, FIGHTERS, GAMES, ROUNDS, SCENE_OF, amount, dayIn, gameName, sides } from '../lib/data';
import { SITES, linkTo, type Link, type Site } from '../lib/links';
import { BACKS, EYES, fromCode, ownLook } from '../lib/look';
import { api, me, next, pick, said, useShelf } from '../lib/me';
import { pageFor } from '../lib/names';
import type { PlayerView, TicketView, Tally } from '../lib/views';
import { Mask } from './Eyes';
import Gift from './Gift';
import Portrait from './Portrait';
import Scene from './Scene';
import Ticket, { STATE, cupName, inTwo } from './Ticket';

// The scene behind a player is the background of their own card. A plain colour gets the city at night.
const SCENES = { city: '/characters', arena: '/watch', night: '/join', bowl: '/leaderboard' } as const;
// How wide one line is, counted in ordinary letters: an M or a W takes the room of one and a half.
const long = (lines: string[]) => Math.max(...lines.map(l => [...l.toUpperCase()].reduce((n, c) => n + ('MW'.includes(c) ? 1.55 : 1), 0)));
// A name stands on one line or two, whichever keeps it biggest.
const inLines = (name: string) => {
  const w = name.split(' '); if (w.length < 2) return w;
  const cuts = w.slice(1).map((_, i) => [w.slice(0, i + 1).join(' '), w.slice(i + 1).join(' ')]);
  return cuts.reduce((a, b) => (long(b) < long(a) ? b : a));
};
const day = (iso: string, how: Intl.DateTimeFormatOptions = { month: 'long', year: 'numeric' }) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', timeZone: 'Africa/Lagos', ...how });

const played = (t: Tally) => t.won + t.drawn + t.lost, record = (t: Tally) => `${t.won} won, ${t.drawn} drawn, ${t.lost} lost`, some = (n: number, what: string) => `${n} ${what} ${n === 1 ? 'match' : 'matches'}`;
const ENDS = { won: 'Won', drawn: 'Draw', lost: 'Lost' } as const;

// One player, for anybody to open: the ghost standing tall, what they have won, and where to find them if they want to be known.
export default function Player({ v }: { v: PlayerView }) {
  const el = useRef<HTMLElement>(null), who = me.use(), mine = who?.name === v.name, look = (mine && who?.look) || fromCode(v.look) || ownLook(0), art = BACKS[look.back].art as keyof typeof SCENES | undefined, { name: scene, fx, alt } = SCENE_OF[SCENES[art ?? 'night']];
  const [links, setLinks] = useState<Link[]>(v.links), [copied, setCopied] = useState(false), [giving, setGiving] = useState(false), lines = inLines(v.name), their = mine ? 'Your' : 'Their', { hidden } = useShelf(), lanes = GAMES.map((g, i) => ({ ...g, i })).filter(g => !hidden.includes(g.i) || played(v.games[g.i]) > 0);

  useGSAP(() => {
    if (!matchMedia(MOVE).matches) return;
    gsap.timeline({ delay: 0.15 }).from('.back .words i', { yPercent: 120, duration: 0.9, stagger: 0.08, ease: 'expo.out' }, 0).from('.figure', { x: 120, autoAlpha: 0, duration: 1, ease: 'expo.out' }, 0)
      .from('.tally > i', { scaleX: 0, duration: 0.9, ease: 'expo.out' }, 0.3).from('.tally div, .facts div', { y: 40, autoAlpha: 0, duration: 0.7, stagger: 0.06, ease: 'power3.out' }, 0.35).from('.dossier > :not(.tally, .facts)', { y: 24, autoAlpha: 0, duration: 0.6, stagger: 0.07, ease: 'power3.out' }, 0.5);
    gsap.utils.toArray<HTMLElement>('.bay').forEach(s => { gsap.from(s.querySelectorAll('h2, .pop'), { y: 60, autoAlpha: 0, duration: 0.7, stagger: 0.07, ease: 'power3.out', scrollTrigger: { trigger: s, start: 'top 78%' } }); });
    gsap.from('.lanes .bar', { scaleX: 0, duration: 1, stagger: 0.06, ease: 'expo.out', scrollTrigger: { trigger: '.lanes', start: 'top 60%' } });
  }, { scope: el });

  const share = async () => {
    const url = location.origin + pageFor(v.name);
    try { if (navigator.share && matchMedia('(hover: none)').matches) return await navigator.share({ title: `${v.name} on GhostCup`, url }); await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { /* they closed it, or the browser said no */ }
  };
  const all = played(v), most = [...v.games.map((g, i) => [GAMES[i].name, played(g)] as const), ...v.others.map(o => [o.title, played(o)] as const)].reduce((a, b) => (b[1] > a[1] ? b : a), ['', 0] as readonly [string, number])[0];
  const sums: [string, number][] = [['Played', all], ['Won', v.won], ['Drawn', v.drawn], ['Lost', v.lost]];
  const facts: [string, string | number][] = [['Win rate', all ? `${Math.round((v.won / all) * 100)}%` : 'Not yet'], ['Cups won', v.cups.length], ['Rank', v.place ? `No. ${v.place}` : 'Not yet'], ['Plays most', most || 'Not yet']];

  return (
    <main ref={el} className={`app player ${scene}-ground`} style={{ ['--eye' as string]: EYES[look.eye].c, ['--long' as string]: long(lines), ['--rows' as string]: lines.length }}>
      <div className="back"><Scene name={scene} fx={fx} alt={alt} now words={<h1 aria-label={v.name}>{lines.map(l => <span key={l}><i>{l}</i></span>)}</h1>} /></div>
      <div className="figure" aria-hidden="true"><Portrait look={look} big /></div>

      <section className="dossier" aria-label="Record">
        {v.live ? <a className="cut big" href="/watch">Watch live</a> : v.in && <p className="place-in">In {v.in.event ?? `the ${GAMES[v.in.game].name} cup, ${dayIn(v.in.day)}`}. <a href={v.in.event && !mine ? `/events?event=${v.in.id}` : '/play'} onClick={() => { if (!v.in!.event) pick.set({ game: v.in!.game, day: v.in!.day }); }}>{mine ? 'See your cup' : 'Enter it too'}</a></p>}
        <dl className="tally"><i />{sums.map(([n, x]) => <div key={n}><dt>{n}</dt><dd>{x}</dd></div>)}</dl>
        <dl className="facts">{facts.map(([n, x]) => <div key={n}><dt>{n}</dt><dd>{x}</dd></div>)}</dl>
        <div className="acts"><button className="cut" type="button" onClick={share}>{copied ? 'Link copied' : 'Share profile'}</button>{mine ? <><a className="plain" href="/characters">Change ghost</a><a className="plain" href="/enter">{v.guest ? 'Keep this ghost' : 'Account'}</a></> : v.gifts.open && (who?.kind === 'account' ? <button className="plain" type="button" onClick={() => setGiving(true)}>Send a gift</button> : <a className="plain" href="/enter" onClick={() => next.set(pageFor(v.name))}>Send a gift</a>)}</div>
        {giving && <Giving name={v.name} onShut={() => setGiving(false)} />}
        <p className="since">{v.guest ? 'A guest, here' : 'Here'} since {day(v.since)}. {links.length ? '' : mine ? 'Nothing here says who you are.' : 'They have not said who they are.'}{v.gifts.got ? ` ${mine ? 'You have' : 'They have'} been sent ${amount(v.gifts.got)} gift coins.` : ''}</p>
      </section>

      {links.length > 0 && <section className="bay found"><h2>{mine ? 'Where people find you' : `Find ${v.name}`}</h2>
        <ul className="tonight">{links.map(l => <li key={l.site} className="pop"><a href={linkTo(l)} target="_blank" rel="noopener noreferrer nofollow"><b>{SITES.find(s => s.id === l.site)!.name}</b><span>@{l.name}</span><span>Open</span></a></li>)}</ul>
        <p className="fine">{mine ? 'Everybody can see these.' : 'The player added these. GhostCup does not check whose they are.'}</p></section>}
      {mine && <section className="bay unmask"><h2>{links.length ? 'Change your links' : 'Want to be known?'}</h2>{who!.kind === 'guest' ? <div className="sheet pop"><p>Add your TikTok, YouTube, Twitch or Instagram here and people can follow you. Guests cannot do this yet, so make an account and keep this ghost first.</p><div className="acts"><a className="cut" href="/enter">Make an account</a></div></div> : <Known links={links} onSaved={setLinks} />}</section>}

      {v.cups.length > 0 && <section className="bay"><h2>{v.cups.length === 1 ? 'One cup won' : `${v.cups.length} cups won`}</h2><ul className="others">{v.cups.slice(0, 10).map((c, i) => <li key={i} className="pop"><b>{c.event ?? `${gameName(c.game, c.title)} cup`}</b><strong>{day(c.at, { month: 'short' })}</strong><span>{gameName(c.game, c.title)}, {c.size > 1 ? `${sides(c.size)}, with a team` : 'alone'}</span></li>)}</ul></section>}

      {mine && <Tickets />}

      <section className="bay"><h2>{their} games</h2>
        <ul className="lanes" style={{ ['--n' as string]: lanes.length }}>{lanes.map(g => { const i = g.i, r = v.games[i], n = played(r), a = ARENAS[i]; return <li key={g.name} className="pop" style={{ ['--at' as string]: a.at, background: a.ground }}>
          <span className="pane" aria-hidden="true">{a.layers.map(l => <img key={l} {...wide(`${a.art}-${l}`)} sizes="(max-width: 599px) 100vw, 60vw" width={1344} height={756} alt="" loading="lazy" decoding="async" />)}</span>
          <b>{g.name}</b><span className="rec">{n ? <><strong>{n} played</strong> {record(r)}</> : 'Not played yet'}</span>{n > 0 && <i className="bar" style={{ width: `${(r.won / n) * 100}%` }} />}</li>; })}</ul>
        {v.others.length > 0 && <ul className="others">{v.others.map(o => <li key={o.title} className="pop"><b>{o.title}</b><strong>{played(o)} played</strong><span>{record(o)}</span></li>)}</ul>}
        {all > 0 && <p className="fine">{[v.of.cup && some(v.of.cup, 'cup'), v.of.friend && some(v.of.friend, 'friend'), v.of.team && some(v.of.team, 'team')].filter(Boolean).join(', ')}. Only cup matches count for the leaderboard.</p>}</section>

      <section className="bay bouts"><h2>Last matches</h2>
        {v.matches.length ? <ol>{v.matches.map((m, i) => { const l = fromCode(m.them.look) ?? ownLook(0); return <li key={i} className={m.end === 'won' ? 'pop beat' : 'pop'}>
          <em>{ENDS[m.end]}</em><Mask finish={FIGHTERS[l.mask].mask} eye={EYES[l.eye].c} mood={m.end === 'won' ? 'lost' : m.end === 'lost' ? 'happy' : 'calm'} /><b>{m.kind === 'team' ? m.them.name : <a href={pageFor(m.them.name)}>{m.them.name}</a>}</b><span className="rec">{gameName(m.game, m.title)}, {m.kind === 'cup' ? `cup, ${ROUNDS[m.round].toLowerCase()}` : m.kind === 'friend' ? 'friend match' : m.sizes ? `${m.sizes[0]}v${m.sizes[1]} team match` : 'team match'}</span><span className="ago">{day(m.at, { month: 'short' })}</span></li>; })}</ol>
          : <div className="nothing pop"><p>{mine ? 'You have not finished a match yet. The first one shows up here.' : `${v.name} has not finished a match yet.`}</p><a className="cut" href="/play">{mine ? 'Play a match' : 'Play against them'}</a></div>}
        <p className="fine">Matches against real people, once both sides have said how they ended. Practice is not on here.</p></section>
    </main>
  );
}

// Their own tickets, and nobody else's. The one they can still use stands in front, the old ones are kept below it.
function Tickets() {
  const [all, setAll] = useState<TicketView[]>([]); useEffect(() => { api<TicketView[]>('tickets').then(setAll, () => {}); }, []);
  const now = all.filter(t => t.cup.status === 'open' || t.cup.status === 'playing'), old = all.filter(t => !now.includes(t));
  if (!all.length) return null;
  return (
    <section className="bay stubs"><h2>{all.length === 1 ? 'Your ticket' : 'Your tickets'}</h2>
      {now.map(t => <div key={t.code} className="in-hand"><Ticket t={t} /><div className="acts"><a className="cut" href={`/cup/${t.cup.id}`}>{t.cup.status === 'open' ? 'See who is in' : 'See who plays who'}</a><a className="plain" href="/play">Go to the Play screen</a></div></div>)}
      {old.length > 0 && <ul className="others">{old.map(t => <li key={t.code}><b><a href={`/cup/${t.cup.id}`}>{cupName(t.cup)}</a></b><strong>{STATE[t.state]}</strong><span>{day(t.cup.startsAt, { month: 'short' })}, ticket {inTwo(t.code)}</span></li>)}</ul>}
      <p className="fine">Only you see this part of your page.</p></section>
  );
}

// Sending this player a gift, from their own page.
function Giving({ name, onShut }: { name: string; onShut: () => void }) {
  const box = useRef<HTMLDialogElement>(null); useEffect(() => { box.current!.showModal(); }, []);
  return (
    <dialog ref={box} className="facing giving" aria-label="Send a gift" onClose={onShut} onClick={e => e.target === box.current && box.current.close()}>
      <div className="sheet"><h2>A gift for {name}</h2><Gift to={[{ key: name, name }]} onSend={async (to, coins) => { await api('gifts', { to, coins }); }} /><button className="plain" type="button" onClick={() => box.current?.close()}>Close</button></div>
    </dialog>
  );
}

// Choosing to be known: four names, all of them optional. Empty ones come off the page.
function Known({ links, onSaved }: { links: Link[]; onSaved: (l: Link[]) => void }) {
  const [f, setF] = useState<Record<Site, string>>(() => Object.fromEntries(SITES.map(s => [s.id, links.find(l => l.site === s.id)?.name ?? ''])) as Record<Site, string>), [busy, setBusy] = useState(false), [note, setNote] = useState(''), [wrong, setWrong] = useState('');
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setWrong(''); setNote('');
    try { const r = await api<{ links: Link[] }>('me/links', f, 'PUT'); onSaved(r.links); setF(Object.fromEntries(SITES.map(s => [s.id, r.links.find(l => l.site === s.id)?.name ?? ''])) as Record<Site, string>); setNote(r.links.length ? 'Saved. Your page shows them now.' : 'Saved. Nothing on your page says who you are.'); }
    catch (x) { setWrong(said(x)); } finally { setBusy(false); }
  };
  return (
    <form className="sheet pop" onSubmit={save}>
      <p>Your mask is yours to keep on. If you want people to know who you are and follow you, add your names here. <b>Everybody will be able to see them.</b> Leave them empty and your page says nothing about who you are.</p>
      <div className="twin">{SITES.map(s => <label key={s.id} className="field text"><span>{s.name}</span><input name={s.id} value={f[s.id]} onChange={e => { setF(o => ({ ...o, [s.id]: e.target.value })); setNote(''); }} placeholder="@yourname" maxLength={120} autoComplete="off" autoCapitalize="none" spellCheck={false} /></label>)}</div>
      {wrong && <p className="wrong" role="alert">{wrong}</p>}
      <div className="acts"><button className="cut" type="submit" disabled={busy}>Save</button>{note && <p className="right" role="status">{note}</p>}</div>
    </form>
  );
}
