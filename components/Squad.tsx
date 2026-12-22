'use client';
import { useCallback, useEffect, useState } from 'react';
import { pace } from '../lib/pace';
import { FIGHTERS, TEAM, gameName, onWhat } from '../lib/data';
import { EYES, fromCode, ownLook } from '../lib/look';
import { api, dare } from '../lib/me';
import type { DoorView, TeamsView } from '../lib/views';
import { Mask } from './Eyes';

export const people = (n: number) => (n === 1 ? '1 player' : `${n} players`);
const face = (code: string) => fromCode(code) ?? ownLook(0);

// The player's team, asked for every three seconds while it is on screen and changing (slower while it is not, lib/pace.ts). While the captain is looking for a match, their page keeps saying so.
export function useSquad(on: boolean) {
  const [v, setV] = useState<TeamsView | null>(null), looking = on && !!v?.team?.looking && v.team.captain;
  const read = useCallback(() => api<TeamsView>('teams').then(t => { setV(t); return t; }, () => null), []);
  useEffect(() => {
    if (!on) return;
    return pace(read, 3000, 12000);
  }, [on, read]);
  useEffect(() => { if (!looking) return; const t = setInterval(() => api<TeamsView>('teams/look', {}).then(setV, () => {}), 9000); return () => clearInterval(t); }, [looking]);
  return { v, setV };
}

// The team on the Play screen: who is in it, the link that brings people in, and finding somebody to play.
export default function Squad({ v, setV, busy, act, wrong, onLeave }: { v: TeamsView; setV: (v: TeamsView) => void; busy: boolean; act: (work: () => Promise<unknown>) => Promise<boolean>; wrong: string; onLeave: () => void }) {
  const t = v.team!, [copied, setCopied] = useState(''), [sure, setSure] = useState(false), waiting = dare.use(), [door, setDoor] = useState<DoorView | null>(null);
  const send = (path: string, body: object, method?: string) => act(async () => setV(await api<TeamsView>(path, body, method)));
  const url = (code: string) => `${location.origin}/join?team=${code}`, copy = (code: string) => navigator.clipboard?.writeText(url(code)).then(() => { setCopied(code); setTimeout(() => setCopied(''), 2500); }, () => {});
  // a match link they opened before they had a team
  useEffect(() => { if (!waiting) return setDoor(null); api<DoorView>(`teams/door/${waiting}`).then(d => (d.mine ? dare.set(null) : setDoor(d)), () => dare.set(null)); }, [waiting, t.size]);
  const fits = !!door && door.against === t.size && door.open, game = gameName(t.game, t.title);

  return (
    <div className="sheet squad">
      <div className="in">
        <h2>{t.name}</h2>
        <p>{game}{onWhat(t.device)}. {t.size} of {TEAM} places taken.{t.won + t.lost > 0 ? ` ${t.won} won, ${t.lost} lost.` : ''}</p>
        <ul className="mates">{t.mates.map(p => { const l = face(p.look); return <li key={p.name}><Mask finish={FIGHTERS[l.mask].mask} eye={EYES[l.eye].c} /><b>{p.name}</b><span>{[p.you && 'You', p.captain && 'Captain', p.tag].filter(Boolean).join(', ')}</span>
          {t.captain && !p.you && <button type="button" disabled={busy} onClick={() => send('teams', { out: p.name }, 'DELETE')}>Take out</button>}</li>; })}</ul>
        {t.size < TEAM && <div className="bring"><p>This link puts people straight into your team.</p><button className="cut dark" type="button" onClick={() => copy(t.join)}>{copied === t.join ? 'Copied' : 'Copy the team link'}</button></div>}
      </div>
      <div className="out">
        {t.captain ? <>
          {door && <p className="tell">{door.team} is waiting for you. {!door.open ? 'They are playing right now.' : fits ? '' : `They want to play ${people(door.against)}, and you are ${t.size}.`} {fits && <button type="button" disabled={busy} onClick={() => act(async () => { await api(`teams/door/${waiting}`, {}); dare.set(null); })}>Play them now</button>} <button type="button" onClick={() => dare.set(null)}>Forget it</button></p>}
          <fieldset disabled={busy || t.looking}><legend>You are {t.size}. How many do you want to play?</legend><div className="chips nums">{Array.from({ length: TEAM }, (_, i) => i + 1).map(n => <label key={n}><input type="radio" name="against" checked={t.against === n} onChange={() => send('teams', { against: n }, 'PUT')} /><span>{t.size}v{n}</span></label>)}</div></fieldset>
          {t.looking ? <p role="status"><b>Looking for {t.against === 1 ? 'one player' : `a team of ${t.against}`} at {game}.</b> Keep this page open. The match starts by itself.</p> : <p>We find a team that is looking too. Or send your match link to a captain you know.</p>}
          <div className="acts"><button className={t.looking ? 'cut dark' : 'cut'} type="button" disabled={busy} onClick={() => send('teams/look', { on: !t.looking })}>{t.looking ? 'Stop looking' : 'Find a match'}</button><button className="plain" type="button" onClick={() => copy(t.dare!)}>{copied === t.dare ? 'Copied' : 'Copy the match link'}</button></div>
        </> : <><h3>Your captain finds the match</h3><p>{t.looking ? `They are looking for ${t.against === 1 ? 'one player' : `a team of ${t.against}`} now.` : 'They can look for a team, or send a link to one.'} It opens here by itself, so keep this page open.</p></>}
        {wrong && <p className="wrong" role="alert">{wrong}</p>}
        <p className="asks"><button type="button" onClick={onLeave}>Play without your team</button><button type="button" disabled={busy} onClick={() => (sure ? send('teams', {}, 'DELETE') : setSure(true))}>{sure ? 'Yes, leave the team' : 'Leave the team'}</button></p>
      </div>
      {v.rivals.length > 0 && <div className="rivals"><h3>Looking right now</h3><ul>{v.rivals.map(r => <li key={r.id}><span className="pairing" aria-hidden="true">{r.looks.map((c, i) => { const l = face(c); return <Mask key={i} finish={FIGHTERS[l.mask].mask} eye={EYES[l.eye].c} />; })}</span><b>{r.name}</b><span>{people(r.size)}, want to play {r.against}</span>
        {t.captain && (r.fits ? <button className="cut dark" type="button" disabled={busy} onClick={() => act(() => api(`teams/rivals/${r.id}`, {}))}>Play them</button> : <em>They need {people(r.against)}</em>)}</li>)}</ul></div>}
    </div>
  );
}
