'use client';
import { useCallback, useEffect, useState } from 'react';
import { pace } from '../lib/pace';
import { FIGHTERS, HOST_BUDGETS, HOST_SIZES, ROUNDS, SCENE_OF, coins, gameName } from '../lib/data';
import { EYES, fromCode, ownLook } from '../lib/look';
import { api, begin, clock, me, next, said } from '../lib/me';
import { SITES, linkTo } from '../lib/links';
import { pageOf } from '../lib/stream';
import type { OwnerRoom, OwnerView, Said, TwoStart } from '../lib/views';
import { Check, Events, Give, Prizes, Shelf } from './Desk';
import { Mask } from './Eyes';
import Scene from './Scene';

const SAYS: Record<Said, string> = { won: 'says they won', lost: 'says they lost', draw: 'says it was a draw' };

// For the owner only: settle fights, see that the coins add up, take a stream down, and find out who is behind a mask when it matters.
export default function Owner() {
  const who = me.use(), start = begin.use(), { name, fx, alt } = SCENE_OF['/owner'], [wrong, setWrong] = useState(''), [key, setKey] = useState('');
  const known = who !== undefined;
  return (
    <main className="app owner night-ground">
      <div className="back"><Scene name={name} fx={fx} alt={alt} now words={<h1><span><i>{who?.owner ? 'Your room' : known ? 'Nobody here' : ''}</i></span></h1>} /></div>
      {who?.owner ? <Room /> : known && <div className="sheet door">
        {start?.home ? <><h2>Open the owner&rsquo;s room</h2><p>This button only exists while the site runs on this computer. It signs you out of {who ? who.name : 'nothing'} and in as the owner. Online, you get in once with the owner&rsquo;s key.</p>
          <div className="acts"><button className="cut" type="button" onClick={async () => { try { await api('auth/home', {}); await me.refresh(); } catch (e) { setWrong(said(e)); } }}>Open it</button><a className="plain" href="/">Back home</a></div>{wrong && <p className="wrong" role="alert">{wrong}</p>}</>
          : who?.kind === 'account' ? <form onSubmit={async e => { e.preventDefault(); setWrong(''); try { await api('owner/claim', { key }); await me.refresh(); } catch (x) { setWrong(said(x)); } }}><h2>This room is for the owner</h2><p>If you run GhostCup, type the owner&rsquo;s key. It works once, for one account.</p>
              <label className="field text"><span>Owner&rsquo;s key</span><input value={key} onChange={e => setKey(e.target.value)} autoComplete="off" spellCheck={false} required /></label>{wrong && <p className="wrong" role="alert">{wrong}</p>}
              <div className="acts"><button className="cut" type="submit">Open the room</button><a className="plain" href="/">Back home</a></div></form>
          : <><h2>This room is for the owner</h2><p>Everybody else can go back home. If you run GhostCup, sign in to your account first.</p><div className="acts"><a className="cut" href="/">Back home</a><a className="plain" href="/enter" onClick={() => next.set('/owner')}>Sign in</a></div></>}
      </div>}
    </main>
  );
}

// Schools, companies and groups who filled in the Run a cup page, newest first. Answered ones sink to the bottom.
function Asked({ v, busy, act }: { v: OwnerView; busy: boolean; act: (work: () => Promise<unknown>) => Promise<boolean> }) {
  const open = v.hosts.filter(h => !h.done).length;
  return (
    <section className="sheet"><h2>{open ? `${open} asking you to run a cup` : 'Nobody asking you to run a cup'}</h2>
      {v.hosts.length ? <ul className="asked">{v.hosts.map(h => <li key={h.id} className={h.done ? 'done' : undefined}>
        <b>{h.who}</b>
        <span>{h.game}, {HOST_SIZES[h.size]?.toLowerCase()} players, {h.day ? new Date(`${h.day}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : 'day not set'}</span>
        <span>Budget {HOST_BUDGETS[h.budget]}</span>
        <span>{h.name}: <a className="plain" href={h.reach.includes('@') ? `mailto:${h.reach}` : `tel:${h.reach.replace(/[^\d+]/g, '')}`}>{h.reach}</a></span>
        <span className="does"><span>Asked {clock(h.at)}</span><button className="plain" type="button" disabled={busy} onClick={() => act(() => api(`owner/hosts/${h.id}`, { done: !h.done }, 'PUT'))}>{h.done ? 'Not answered yet' : 'Mark answered'}</button></span>
      </li>)}</ul> : <p>When a school, company or group fills in the Run a cup page, it waits here with their phone or email.</p>}
    </section>
  );
}

// The picture a phone scans, drawn square by square with a white edge around it so a camera can find it
const Qr = ({ rows }: { rows: string[] }) => {
  const n = rows.length, d = rows.flatMap((r, y) => [...r].map((c, x) => (c === '1' ? `M${x} ${y}h1v1h-1z` : ''))).join('');
  return <svg className="qr" viewBox={`-4 -4 ${n + 8} ${n + 8}`} role="img" aria-label="A picture code to scan with your phone"><rect x={-4} y={-4} width={n + 8} height={n + 8} fill="#fff" /><path d={d} fill="#000" /></svg>;
};

// 2-step sign-in for this account: the password and a code from the owner's phone. One question at a time
function Two({ on, reload }: { on: boolean; reload: () => Promise<unknown> }) {
  const [setup, setSetup] = useState<TwoStart | null>(null), [off, setOff] = useState(false), [otp, setOtp] = useState(''), [wrong, setWrong] = useState(''), [busy, setBusy] = useState(false), [done, setDone] = useState('');
  const go = async (work: () => Promise<unknown>) => { if (busy) return; setBusy(true); setWrong(''); try { await work(); } catch (e) { setWrong(said(e)); } finally { setBusy(false); } };
  const stop = () => { setSetup(null); setOff(false); setOtp(''); setWrong(''); };
  const code = <label className="field text"><span>The 6-digit code on your phone</span><input value={otp} onChange={e => setOtp(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={7} required /></label>;
  const oops = wrong && <p className="wrong" role="alert">{wrong}</p>;
  if (setup) return (
    <section className="sheet two"><h2>Scan this with your phone</h2>
      <p>Point your iPhone&rsquo;s camera at it, or an app like Google Authenticator. Your phone then shows a new 6-digit code for GhostCup every 30 seconds.</p>
      <Qr rows={setup.qr} />
      <p className="tip">Already on your phone? <a className="plain" href={setup.uri}>Add it to this phone</a>. Cannot scan? Type this key into the app: <code className="key">{setup.secret.match(/.{1,4}/g)!.join(' ')}</code></p>
      <form onSubmit={e => { e.preventDefault(); go(async () => { await api('owner/two', { otp }); stop(); setDone('2-step sign-in is on. Every other phone and computer signed in to this account is now signed out.'); await reload(); }); }}>
        {code}{oops}
        <div className="acts"><button className="cut" type="submit" disabled={busy}>Turn it on</button><button className="plain" type="button" onClick={stop}>Not now</button></div>
      </form>
    </section>);
  if (!on) return (
    <section className="sheet two"><h2>2-step sign-in is off</h2>
      <p>Turn it on, so a stolen password alone cannot open this room. Signing in will then need your password and a code from your phone.</p>{oops}
      <div className="acts"><button className="cut" type="button" disabled={busy} onClick={() => go(async () => { setDone(''); setSetup(await api<TwoStart>('owner/two', {})); })}>Turn it on</button></div>
    </section>);
  return (
    <section className="sheet two"><h2>2-step sign-in is on</h2>
      {done ? <p className="right" role="status">{done}</p> : <p>Signing in to this account needs your password and the code from your phone.</p>}
      <p className="tip">Lost your phone? Sign in with your password, press Lost your phone, and type the owner&rsquo;s key instead of the code. Keep the key file safe.</p>
      {off ? <form onSubmit={e => { e.preventDefault(); go(async () => { await api('owner/two', { otp }, 'DELETE'); stop(); setDone(''); await reload(); }); }}>
        {code}{oops}
        <div className="acts"><button className="cut dark" type="submit" disabled={busy}>Turn it off</button><button className="plain" type="button" onClick={stop}>Keep it on</button></div>
      </form> : <div className="acts"><button className="plain" type="button" onClick={() => { setDone(''); setOff(true); }}>Turn it off</button></div>}
    </section>);
}

function Room() {
  const [v, setV] = useState<OwnerRoom | null>(null), [wrong, setWrong] = useState(''), [busy, setBusy] = useState(false), [real, setReal] = useState<Record<string, string>>({});
  const load = useCallback(() => api<OwnerRoom>('owner').then(o => { setV(o); return o; }, e => { setWrong(said(e)); return null; }), []);
  useEffect(() => pace(load, 10000, 30000), [load]);
  const act = async (work: () => Promise<unknown>) => { setBusy(true); setWrong(''); try { await work(); await load(); return true; } catch (e) { setWrong(said(e)); return false; } finally { setBusy(false); } };
  const email = (id: string) => act(async () => { const r = await api<{ email: string }>(`owner/people/${id}`, {}); setReal(o => ({ ...o, [id]: r.email })); });
  if (!v) return <div className="sheet door"><p>{wrong || 'Opening.'}</p></div>;
  const m = v.money, sums: [string, number][] = [['Given out', m.made], ['Players hold', m.players], ...(m.cups ? [['Waiting in cups', m.cups] as [string, number]] : []), ...(m.entries ? [['Paid to enter events', m.entries] as [string, number]] : []), ...(m.fees ? [['Kept before cups were free', m.fees] as [string, number]] : []), ...(m.gifts ? [['Gift coins', m.gifts] as [string, number]] : []), ...(m.bank ? [['Cashed out before', m.bank] as [string, number]] : [])];
  return (
    <div className="desk">
      {wrong && <p className="wrong said" role="alert">{wrong}</p>}
      <Two on={v.two} reload={load} />
      <Give v={v} busy={busy} act={act} real={real} onEmail={email} />
      <Asked v={v} busy={busy} act={act} />
      <Events v={v} busy={busy} act={act} />
      <Check />
      <section className="sheet"><h2>{v.fights.length ? `${v.fights.length} to settle` : 'Nothing to settle'}</h2>
        {v.fights.length ? <ul className="fights">{v.fights.map(f => <li key={f.id}>
          <p><b>{f.event ? `${f.event}, ` : ''}{gameName(f.game, f.title)}, {ROUNDS[f.round].toLowerCase()}</b> Code <span className="code">{f.code}</span> Waiting since {clock(f.since).replace(/^today at /, '')}{f.again ? `, replay ${f.again}` : ''}</p>
          <div className="both">{(['a', 'b'] as const).map((s, i) => <div key={s}><h3>Player {i + 1}</h3><p>{SAYS[f[s] as Said] ?? 'has not answered'}</p>
            {f.proofs.filter(p => p.side === s).map(p => p.link ? <a key={p.id} className="plain" href={p.link} target="_blank" rel="noreferrer nofollow">Open the recording ({new URL(p.link).hostname})</a> : <a key={p.id} className="snap" href={`/api/owner/proofs/${p.id}`} target="_blank" rel="noreferrer"><img src={`/api/owner/proofs/${p.id}`} alt={p.kind === 'score' ? 'The score screen they sent' : 'The recording picture they sent'} /></a>)}
            {!f.proofs.some(p => p.side === s) && <p className="tip">No proof yet.</p>}</div>)}</div>
          <div className="acts"><button className="cut" type="button" disabled={busy} onClick={() => act(() => api(`owner/matches/${f.id}/ruling`, { pick: 'a' }))}>Player 1 won</button><button className="cut" type="button" disabled={busy} onClick={() => act(() => api(`owner/matches/${f.id}/ruling`, { pick: 'b' }))}>Player 2 won</button><button className="cut dark" type="button" disabled={busy} onClick={() => act(() => api(`owner/matches/${f.id}/ruling`, { pick: 'again' }))}>Play it again</button></div>
        </li>)}</ul> : <p>When two real players disagree, both of their recordings wait here for you. If you take longer than 30 minutes, the server decides from who sent one. An event with a real prize always waits for you.</p>}
      </section>
      <Shelf v={v} busy={busy} act={act} />
      <Prizes v={v} busy={busy} act={act} />

      <section className="sheet"><h2>Coins</h2><dl className="sums">{sums.map(([n, x]) => <div key={n}><dt>{n}</dt><dd>{coins(Math.abs(x))}</dd></div>)}</dl><p className={m.off ? 'wrong' : 'right'}>{m.off ? `The record is off by ${coins(m.off)}. Something is wrong.` : 'Every coin is accounted for.'}</p></section>

      {v.live.length > 0 && <section className="sheet"><h2>On the Watch page</h2><ul className="people">{v.live.map(l => <li key={l.id}><b>{l.names.join(' and ')}</b><span>{gameName(l.game, l.title)}</span><span>{l.links.map(s => <a key={s.id} className="plain" href={pageOf(s)} target="_blank" rel="noreferrer">{s.site === 'youtube' ? 'YouTube' : s.site === 'ghostcup' ? 'Live here' : s.id}</a>)}</span><button className="plain" type="button" disabled={busy} onClick={() => act(() => api(`owner/matches/${l.id}/stream`, undefined, 'DELETE'))}>Take it down</button></li>)}</ul></section>}

      <section className="sheet"><h2>{v.people.length} {v.people.length === 1 ? 'person' : 'people'}</h2><p>You can look up the email behind a mask. Each time you do, it is written down. A suspended account opens again by itself when its time is up. A banned one stays shut. When two accounts have been used in one browser, it says so under both. They can still be two people who share a phone, so look before you ban.</p>
        <ul className="people">{v.people.map(p => { const l = fromCode(p.look) ?? ownLook(0); return <li key={p.id}><Mask finish={FIGHTERS[l.mask].mask} eye={EYES[l.eye].c} /><b>{p.name}</b><span>{p.won} won, {p.lost} lost</span><span>{coins(p.balance)}</span>
          <span className="does">{p.kind === 'guest' ? <span>Guest</span> : real[p.id] ? <span className="real">{real[p.id]}</span> : <button className="plain" type="button" disabled={busy} onClick={() => email(p.id)}>Show the email</button>}
            <button className="plain" type="button" disabled={busy} onClick={() => act(() => api(`owner/people/${p.id}`, p.shut ? { closed: false } : { days: 7 }, 'PUT'))}>{p.shut ? 'Open again' : 'Suspend 7 days'}</button>
            {p.shut ? <span>{p.shut.until ? `Suspended until ${new Date(p.shut.until).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}` : 'Banned'}</span> : <><button className="plain" type="button" disabled={busy} onClick={() => act(() => api(`owner/people/${p.id}`, { days: 30 }, 'PUT'))}>Suspend 30 days</button><button className="plain" type="button" disabled={busy} onClick={() => act(() => api(`owner/people/${p.id}`, { closed: true }, 'PUT'))}>Ban</button></>}
            {p.twins.length > 0 && <span className="twins">Same browser as {p.twins.join(', ')}</span>}
            {p.links.length > 0 && <><span>{p.links.map(l => <a key={l.site} className="plain" href={linkTo(l)} target="_blank" rel="noreferrer nofollow">{SITES.find(s => s.id === l.site)!.name}</a>)}</span><button className="plain" type="button" disabled={busy} onClick={() => act(() => api(`owner/people/${p.id}/links`, undefined, 'DELETE'))}>Take the links off</button></>}</span></li>; })}</ul></section>
    </div>
  );
}
