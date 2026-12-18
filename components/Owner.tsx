'use client';
import { useCallback, useEffect, useState } from 'react';
import { FIGHTERS, GAMES, ROUNDS, SCENE_OF, coins } from '../lib/data';
import { EYES, fromCode, ownLook } from '../lib/look';
import { api, begin, clock, me, said } from '../lib/me';
import { pageOf } from '../lib/stream';
import type { OwnerView, Said } from '../lib/views';
import { Mask } from './Eyes';
import Scene from './Scene';

const SAYS: Record<Said, string> = { won: 'says they won', lost: 'says they lost', draw: 'says it was a draw' };

// For the owner only: settle fights, see that the coins add up, take a stream down, and find out who is behind a mask when it matters.
export default function Owner() {
  const who = me.use(), start = begin.use(), { name, fx, alt } = SCENE_OF['/owner'], [wrong, setWrong] = useState('');
  const known = who !== undefined;
  return (
    <main className="app owner night-ground">
      <div className="back"><Scene name={name} fx={fx} alt={alt} now words={<h1><span><i>{who?.owner ? 'Your room' : known ? 'Nobody here' : ''}</i></span></h1>} /></div>
      {who?.owner ? <Room /> : known && <div className="sheet door">
        {start?.home ? <><h2>Open the owner&rsquo;s room</h2><p>This button only exists while the site runs on this computer. It signs you out of {who ? who.name : 'nothing'} and in as the owner. Online, you get in by putting your email in OWNER_EMAILS and signing in with Google.</p>
          <div className="acts"><button className="cut" type="button" onClick={async () => { try { await api('auth/home', {}); await me.refresh(); } catch (e) { setWrong(said(e)); } }}>Open it</button><a className="plain" href="/">Back home</a></div>{wrong && <p className="wrong" role="alert">{wrong}</p>}</>
          : <><h2>This link does not lead anywhere</h2><div className="acts"><a className="cut" href="/">Back to the landing page</a></div></>}
      </div>}
    </main>
  );
}

function Room() {
  const [v, setV] = useState<OwnerView | null>(null), [wrong, setWrong] = useState(''), [busy, setBusy] = useState(false), [real, setReal] = useState<Record<string, string>>({});
  const load = useCallback(() => api<OwnerView>('owner').then(setV, e => setWrong(said(e))), []);
  useEffect(() => { load(); const t = setInterval(() => { if (!document.hidden) load(); }, 10000); return () => clearInterval(t); }, [load]);
  const act = async (work: () => Promise<unknown>) => { setBusy(true); setWrong(''); try { await work(); await load(); } catch (e) { setWrong(said(e)); } finally { setBusy(false); } };
  if (!v) return <div className="sheet door"><p>{wrong || 'Opening.'}</p></div>;
  const m = v.money, sums: [string, number][] = [['Given out', m.made], ['Players hold', m.players], ['In pots', m.pots], ['The 10%', m.fees], ...(m.bank ? [['Cashed out before', m.bank] as [string, number]] : [])];
  return (
    <div className="desk">
      {wrong && <p className="wrong" role="alert">{wrong}</p>}
      <section className="sheet"><h2>{v.fights.length ? `${v.fights.length} to settle` : 'Nothing to settle'}</h2>
        {v.fights.length ? <ul className="fights">{v.fights.map(f => <li key={f.id}>
          <p><b>{GAMES[f.game].name}, {ROUNDS[f.round].toLowerCase()}</b> Code <span className="code">{f.code}</span> Waiting since {clock(f.since).replace(/^today at /, '')}{f.again ? `, replay ${f.again}` : ''}</p>
          <div className="both">{(['a', 'b'] as const).map((s, i) => <div key={s}><h3>Player {i + 1}</h3><p>{SAYS[f[s] as Said] ?? 'has not answered'}</p>
            {f.proofs.filter(p => p.side === s).map(p => p.link ? <a key={p.id} className="plain" href={p.link} target="_blank" rel="noreferrer nofollow">Open the recording ({new URL(p.link).hostname})</a> : <a key={p.id} className="snap" href={`/api/owner/proofs/${p.id}`} target="_blank" rel="noreferrer"><img src={`/api/owner/proofs/${p.id}`} alt={p.kind === 'score' ? 'The score screen they sent' : 'The recording picture they sent'} /></a>)}
            {!f.proofs.some(p => p.side === s) && <p className="tip">No proof yet.</p>}</div>)}</div>
          <div className="acts"><button className="cut" type="button" disabled={busy} onClick={() => act(() => api(`owner/matches/${f.id}/ruling`, { pick: 'a' }))}>Player 1 won</button><button className="cut" type="button" disabled={busy} onClick={() => act(() => api(`owner/matches/${f.id}/ruling`, { pick: 'b' }))}>Player 2 won</button><button className="cut dark" type="button" disabled={busy} onClick={() => act(() => api(`owner/matches/${f.id}/ruling`, { pick: 'again' }))}>Play it again</button></div>
        </li>)}</ul> : <p>When two real players disagree, both of their recordings wait here for you. If you take longer than 30 minutes, the server decides from who sent one.</p>}
      </section>

      <section className="sheet"><h2>Coins</h2><dl className="sums">{sums.map(([n, x]) => <div key={n}><dt>{n}</dt><dd>{coins(Math.abs(x))}</dd></div>)}</dl><p className={m.off ? 'wrong' : 'right'}>{m.off ? `The record is off by ${coins(m.off)}. Something is wrong.` : 'Every coin is accounted for.'}</p></section>

      {v.live.length > 0 && <section className="sheet"><h2>On the Watch page</h2><ul className="people">{v.live.map(l => <li key={l.id}><b>{l.names.join(' and ')}</b><span>{GAMES[l.game].name}</span><span>{l.links.map(s => <a key={s.id} className="plain" href={pageOf(s)} target="_blank" rel="noreferrer">{s.site === 'youtube' ? 'YouTube' : s.id}</a>)}</span><button className="plain" type="button" disabled={busy} onClick={() => act(() => api(`owner/matches/${l.id}/stream`, undefined, 'DELETE'))}>Take it down</button></li>)}</ul></section>}

      <section className="sheet"><h2>{v.people.length} {v.people.length === 1 ? 'person' : 'people'}</h2><p>Each time you look behind a mask, it is written down.</p>
        <ul className="people">{v.people.map(p => { const l = fromCode(p.look) ?? ownLook(0); return <li key={p.id}><Mask finish={FIGHTERS[l.mask].mask} eye={EYES[l.eye].c} /><b>{p.name}</b><span>{p.won} won, {p.lost} lost</span><span>{coins(p.balance)}</span>
          {p.kind === 'guest' ? <span>Guest</span> : real[p.id] ? <span className="real">{real[p.id]}</span> : <button className="plain" type="button" disabled={busy} onClick={() => act(async () => { const r = await api<{ email: string; name: string | null }>(`owner/people/${p.id}`, {}); setReal(o => ({ ...o, [p.id]: `${r.name ?? 'No name'}, ${r.email}` })); })}>Show who this is</button>}</li>; })}</ul></section>
    </div>
  );
}
