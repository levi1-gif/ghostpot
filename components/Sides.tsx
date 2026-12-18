'use client';
import { useEffect, useState } from 'react';
import { FIGHTERS, GAMES, LEAST, MOST, ROUNDS, amount, coins, winBack } from '../lib/data';
import { EYES, fromCode, ownLook } from '../lib/look';
import { api, next, said, startsAt, type Me } from '../lib/me';
import type { Backed, Backing, CupView } from '../lib/views';
import { Mask } from './Eyes';

const PUT = [LEAST, 50, 100, MOST];
const face = (code: string) => fromCode(code) ?? ownLook(0);
const left = (until: string, now: number) => { const s = Math.max(0, Math.round((new Date(until).getTime() - now) / 1000)); return s > 3600 ? startsAt({ day: 1, startsAt: until }) : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const how = (b: Backed) => (b.paid === null ? 'Still being played' : b.paid === b.coins ? 'Coins given back' : b.paid ? `Won ${amount(b.paid)}` : 'Lost');

// Fans put free coins behind one side of a match. It opens when a cup is drawn and closes when the match begins.
export default function Sides({ backing, backed, soon, who, onDone }: { backing: Backing[]; backed: Backed[]; soon: CupView | undefined; who: Me | null | undefined; onDone: () => Promise<unknown> }) {
  const [on, setOn] = useState<{ match: string; side: 'a' | 'b' } | null>(null), [put, setPut] = useState(50), [busy, setBusy] = useState(false), [wrong, setWrong] = useState(''), [now, setNow] = useState(() => Date.now()), some = backing.length > 0;
  useEffect(() => { if (!some) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [some]);
  const go = async () => {
    if (!on || busy) return;
    setBusy(true); setWrong('');
    try { await api(`matches/${on.match}/back`, { side: on.side, coins: put }); setOn(null); } catch (e) { setWrong(said(e)); } finally { await onDone(); setBusy(false); }
  };
  return (
    <section className="bay sides-of"><h2>Back a side</h2>
      <p className="pop lead">When a cup is drawn, its matches wait here for three minutes before they start. Put {LEAST} to {coins(MOST)} behind one player. If they win, you get yours back and a share of what the other side put in, minus 10%.</p>
      {some ? <ul className="fixtures">{backing.map(m => {
        const sum = m.a.coins + m.b.coins, open = on?.match === m.match ? on.side : null, same = open && m[open].coins + put, other = open && m[open === 'a' ? 'b' : 'a'].coins;
        return <li key={m.match} className="pop"><p className="what"><span>{GAMES[m.game].name}, {ROUNDS[m.round].toLowerCase()}</span><span>Closes {/^\d+:\d\d$/.test(left(m.until, now)) ? 'in ' : ''}{left(m.until, now)}</span></p>
          <div className="ends">{(['a', 'b'] as const).map(s => { const l = face(m[s].look); return <button key={s} type="button" aria-pressed={(m.mine ?? open) === s} disabled={!!m.mine || busy} style={{ ['--eye' as string]: EYES[l.eye].c }} onClick={() => { setWrong(''); setOn({ match: m.match, side: s }); }}><Mask className={s === 'a' ? 'flip' : ''} finish={FIGHTERS[l.mask].mask} eye={EYES[l.eye].c} mood={(m.mine ?? open) === s ? 'angry' : 'calm'} /><b>{m[s].name}</b><span>{m.mine === s ? 'Your side, ' : ''}{coins(m[s].coins)}</span></button>; })}</div>
          <i className="tilt" style={{ ['--a' as string]: `${sum ? (m.a.coins / sum) * 100 : 50}%` }} />
          {open && !m.mine && (who ? <div className="put"><div className="chips nums" role="group" aria-label="How many coins">{PUT.map(n => <label key={n}><input type="radio" name="put" checked={put === n} onChange={() => setPut(n)} /><span>{n}</span></label>)}</div>
            <p>{other ? `If ${m[open].name} wins now, you get ${coins(winBack(put, same!, other))} back.` : 'Nobody has backed the other side yet. If nobody does, you get your coins back.'}</p>
            <button className="cut" type="button" disabled={busy} onClick={go}>Back {m[open].name} with {put}</button></div>
            : <p className="put">You need a ghost and some free coins first. <a href="/enter" onClick={() => next.set('/watch')}>Create account</a></p>)}</li>;
      })}</ul> : <p className="pop none">No match is open right now. The next cup starts {soon ? startsAt(soon) : 'this evening'}.</p>}
      {wrong && <p className="wrong" role="alert">{wrong}</p>}
      {backed.length > 0 && <ul className="picked">{backed.map(b => <li key={b.match}><span>{GAMES[b.game].name}</span><b>{b.side === 'a' ? b.a : b.b} <span>against</span> {b.side === 'a' ? b.b : b.a}</b><span>You put in {amount(b.coins)}</span><em className={b.paid && b.paid > b.coins ? 'up' : ''}>{how(b)}</em></li>)}</ul>}
    </section>
  );
}
