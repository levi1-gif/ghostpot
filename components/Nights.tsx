'use client';
import { useEffect, useState } from 'react';
import { wide } from '../lib/art';
import { ARENAS, FIGHTERS, GAMES, coins, gameName, ruleOf, sides } from '../lib/data';
import { EYES, fromCode, ownLook } from '../lib/look';
import { api, clock, next, pick, useShelf, type Me } from '../lib/me';
import { travel } from '../lib/motion';
import type { EventView, TeamsView } from '../lib/views';
import { Mask } from './Eyes';

// The events: cups with a name, a time and a prize of their own. The next one fills the screen, the others stand below it.
const up = (s: string) => s.charAt(0).toUpperCase() + s.slice(1), face = (code: string) => fromCode(code) ?? ownLook(0);
// a game that is not on our list borrows one of the paintings, always the same one for the same name
export const arena = (e: { game: number; title: string | null }) => ARENAS[e.game < GAMES.length ? e.game : [...(e.title ?? '')].reduce((n, c) => n + c.charCodeAt(0), 0) % ARENAS.length];
export const prizeOf = (e: { prize: number; gift: string | null }) => (e.gift ? (e.prize ? `${e.gift} and ${coins(e.prize)}` : e.gift) : coins(e.prize));
export const whenOf = (e: EventView) => (e.status === 'playing' ? 'On now' : e.status === 'won' ? 'Over' : up(clock(e.startsAt)));
const inIt = (e: EventView) => `${e.taken} of ${e.places} ${e.size > 1 ? 'teams' : 'players'}`;

export const Painting = ({ e, sizes }: { e: { game: number; title: string | null }; sizes: string }) => { const a = arena(e); return <span className="pane" aria-hidden="true" style={{ background: a.ground, ['--at' as string]: a.at }}>{a.layers.map(l => <img key={l} {...wide(`${a.art}-${l}`)} sizes={sizes} width={1344} height={756} alt="" decoding="async" />)}</span>; };
const Crowd = ({ e }: { e: EventView }) => (e.faces.length ? <span className="crowd-in" aria-hidden="true">{e.faces.map((p, i) => { const l = face(p.look); return <Mask key={i} finish={FIGHTERS[l.mask].mask} eye={EYES[l.eye].c} />; })}</span> : null);

export default function Nights({ list, onOpen }: { list: EventView[]; onOpen: (e: EventView) => void }) {
  return (
    <section className="nights" aria-label="Events">
      <ul>{list.map((e, i) => <li key={e.id} className={i ? 'bout-of' : 'bout-of lead'}><button type="button" onClick={() => onOpen(e)}>
        <Painting e={e} sizes={i ? '(max-width: 599px) 160vw, 60vw' : '100vw'} />
        <span className="named"><b className="name-of">{e.event}</b><span className="rec">{gameName(e.game, e.title)}, {sides(e.size)}</span></span>
        {e.winner ? <span className="facts-of"><span><small>Winner</small><b>{e.winner.name}</b></span></span>
          : <span className="facts-of"><span><small>Starts</small><b>{whenOf(e)}</b></span><span><small>{e.size > 1 ? 'Each winner gets' : 'Winner gets'}</small><b>{prizeOf(e)}</b></span><span><small>In</small><b>{e.taken} of {e.places}</b></span></span>}
        {!i && <span className="last"><span className="cut big">{e.yours ? 'You are in' : e.status === 'open' ? (e.taken < e.places ? 'Enter for free' : 'It is full') : 'See more'}</span><Crowd e={e} /></span>}
      </button></li>)}</ul>
    </section>
  );
}

// What opens when somebody presses an event: all there is to know, and the button that puts them in it.
export function Night({ e, who, busy, wrong, tag, onEnter, onShut }: { e: EventView; who: Me | null; busy: boolean; wrong: string; tag: React.ReactNode; onEnter: () => void; onShut: () => void }) {
  const { added } = useShelf(), [t, setT] = useState<TeamsView['team'] | undefined>(undefined), team = e.size > 1, plays = gameName(e.game, e.title);
  const inside = !!who; useEffect(() => { if (team && inside) api<TeamsView>('teams').then(v => setT(v.team), () => setT(null)); }, [team, inside]);
  const open = e.status === 'open' && e.taken < e.places && !e.yours, guest = !!e.gift && who?.kind === 'guest', same = !!t && t.game === e.game && (t.title ?? '').toLowerCase() === (e.title ?? '').toLowerCase();
  const no = !open || !who ? '' : guest ? 'This prize is a real one, so you need an account to enter.' : !team || t === undefined ? '' : !t ? `This one is for teams of ${e.size}. Make yours first, then come back here.` : !same ? `Your team plays ${gameName(t.game, t.title)}. This event is for ${plays} teams.` : !t.captain ? 'Your captain enters the whole team. Send them the link to this event.' : t.size !== e.size ? `You need exactly ${e.size} players in your team, and you have ${t.size}.` : '';
  const toTeam = () => { pick.set({ game: e.game, title: e.title ?? undefined, day: 0, how: 'team' }); onShut(); travel('/play'); };
  return (
    <div className="sheet">
      <div className="poster"><Painting e={e} sizes="(max-width: 599px) 160vw, 1100px" /><h2>{e.event}</h2><Crowd e={e} /></div>
      <div className="deal">
        <dl className="terms-of"><div><dt>Game</dt><dd>{plays}, {sides(e.size)}</dd></div><div><dt>Starts</dt><dd>{whenOf(e)}</dd></div><div><dt>{team ? 'Each winner gets' : 'Winner gets'}</dt><dd>{prizeOf(e)}</dd></div><div><dt>In</dt><dd>{inIt(e)}</dd></div></dl>
        {e.about && <p className="about-it">{e.about}</p>}
        {e.status === 'won' ? <p>{e.winner ? `${e.winner.name} won it.` : 'It is over.'}</p> : e.status === 'playing' ? <p>{e.yours ? 'You are in it. Your match is on the Play screen.' : 'It has started, so nobody else can enter. Matches that are streamed show on the Watch page.'}</p>
          : <p>{ruleOf(e.game, team, e.title, added)} {team ? `The captain enters, and ${e.size === 2 ? 'both' : `all ${e.size}`} of you play every match.` : ''} Losing once puts you out. It needs at least {e.least} {team ? 'teams' : 'players'}, or it is called off. We send no reminders, so be on the Play screen when it starts.</p>}
        {e.yours && e.status === 'open' && <p className="tell">{team ? 'Your team is in.' : 'You are in.'} Be on the Play screen {clock(e.startsAt)}.</p>}
        {no && <p className="tell">{no}</p>}
        {open && who && !no && !team && tag}
        {wrong && <p className="wrong" role="alert">{wrong}</p>}
        <div className="acts">
          {e.yours ? <a className="cut" href="/play">Go to the Play screen</a> : e.status === 'playing' ? <a className="cut" href="/watch">Watch</a>
            : open && (guest || !who ? <a className="cut" href="/enter" onClick={() => next.set(`/events?event=${e.id}`)}>{who ? 'Make an account' : 'Sign in to enter'}</a> : no ? (!t || !same || t.captain) && <button className="cut" type="button" onClick={toTeam}>{t ? 'Go to your team' : 'Make a team'}</button> : <button className="cut" type={team ? 'button' : 'submit'} form={team ? undefined : 'take'} disabled={busy || (team && t === undefined)} onClick={team ? onEnter : undefined}>{team ? 'Enter your team' : 'Enter for free'}</button>)}
          {(e.taken > 0 || e.status !== 'open') && <a className="plain" href={`/cup/${e.id}`}>{e.status === 'open' ? 'See who is in' : e.status === 'playing' ? 'See who plays who' : 'See every match'}</a>}
          <button className="plain" type="button" onClick={onShut}>Close</button></div>
      </div>
    </div>
  );
}
