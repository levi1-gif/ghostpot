'use client';
import { useState } from 'react';
import { DEVICES, FIELDS, GAMES, HERE_MINUTES, OTHER, PER_NAIRA, TEAM, amount, coins, gameName, playsOn, sides } from '../lib/data';
import { begin, api, clock, cups, forField, said } from '../lib/me';
import type { OwnerView, TicketView } from '../lib/views';
import Ticket from './Ticket';

// The owner's controls: events, real prizes to hand over, the games on the site, and what an evening cup pays.
type Act = (work: () => Promise<unknown>) => Promise<boolean>;
type Ev = OwnerView['events'][number];
const DAY = 864e5, KINDS = [['', 'Only coins'], ['cash', 'Money'], ['merch', 'Merch'], ['gadget', 'A gadget']] as const;
const PRICES = [0, 50000, 100000, 200000];
const STATE = { open: 'Open', playing: 'Being played', won: 'Over', off: 'Called off' } as const;
// everybody else's pages show the change the next time they ask, this browser right away
const tell = () => { begin.refresh(); cups.refresh(); };
const who = (n: number, size: number) => (size > 1 ? (n === 1 ? 'team' : 'teams') : n === 1 ? 'player' : 'players');

// The next evening at eight, at least a day away, so there is time to tell people
const eight = () => { const d = new Date(Date.now() + DAY); d.setHours(20, 0, 0, 0); return forField(d); };

function Form({ v, e, busy, act, onDone }: { v: OwnerView; e: Ev | null; busy: boolean; act: Act; onDone: () => void }) {
  const list = [...v.games.map((g, i) => ({ ...g, id: g.builtin ? i : OTHER })).filter(g => !g.hidden || (e && gameName(e.game, e.title) === g.name))], taken = e?.taken ?? 0, known = (f: { game: number; title: string }) => list.some(g => g.id === f.game && (g.builtin || f.title === g.name));
  const [f, setF] = useState(() => e ? { name: e.event, game: e.game, title: e.title ?? '', typed: !known({ game: e.game, title: e.title ?? '' }), device: e.device, size: e.size, places: e.places, least: String(e.least), prize: String(e.prize), fee: String(e.fee), other: !PRICES.includes(e.fee), at: forField(new Date(e.startsAt)), about: e.about, kind: e.kind ?? '', gift: e.gift ?? '' }
    : { name: '', game: list[0].id, title: list[0].builtin ? '' : list[0].name, typed: false, device: GAMES[list[0].id]?.on ?? 0, size: 1, places: 16, least: '2', prize: String(v.prize), fee: '0', other: false, at: eight(), about: '', kind: '' as string, gift: '' });
  const put = (x: Partial<typeof f>) => setF(o => ({ ...o, ...x })), each = f.size > 1 ? 'each player in the winning team' : 'the winner', fee = Number(f.fee) || 0;
  // the server says no in words of its own. Only what it cannot know is asked here
  const save = async () => { if (await act(() => api(e ? `owner/events/${e.id}` : 'owner/events', { ...f, at: new Date(f.at).toISOString() }, e ? 'PUT' : 'POST'))) { tell(); onDone(); } };
  return (
    <form className="make" onSubmit={x => { x.preventDefault(); save(); }}>
      <label className="field text wide"><span>Name of the event</span><input value={f.name} onChange={x => put({ name: x.target.value })} placeholder="Like: Lagos Friday Cup" minLength={3} maxLength={40} autoComplete="off" required /></label>
      <fieldset className="wide" disabled={taken > 0}><legend>Game</legend><div className="chips">{list.map(g => <label key={g.name}><input type="radio" name="ev-game" checked={!f.typed && f.game === g.id && (g.builtin || f.title === g.name)} onChange={() => put({ game: g.id, title: g.builtin ? '' : g.name, typed: false, device: GAMES[g.id]?.on ?? 0 })} /><span>{g.name}</span></label>)}<label><input type="radio" name="ev-game" checked={f.typed} onChange={() => put({ game: OTHER, title: '', typed: true, device: 0 })} /><span>Other game</span></label></div>
        {f.typed && <label className="field text other"><span>Type the game</span><input value={f.title} onChange={x => put({ title: x.target.value })} placeholder="Like: Blood Strike" minLength={2} maxLength={30} autoComplete="off" required /></label>}{f.typed && <p className="hint">Use the note at the bottom to say how a match is won, so nobody argues about it.</p>}</fieldset>
      <fieldset className="wide" disabled={taken > 0}><legend>Everybody plays on</legend><div className="chips">{DEVICES.map((x, i) => (!GAMES[f.game]?.only || i === GAMES[f.game].on) && <label key={x}><input type="radio" name="ev-device" checked={f.device === i} onChange={() => put({ device: i })} /><span>{x}</span></label>)}</div>
        {f.device === 0 && <p className="hint">A phone player can be drawn against a console player. Only pick this if the game lets them meet.</p>}</fieldset>
      <fieldset disabled={taken > 0}><legend>Who plays who</legend><div className="chips">{Array.from({ length: TEAM }, (_, i) => i + 1).map(n => <label key={n}><input type="radio" name="ev-size" checked={f.size === n} onChange={() => put({ size: n })} /><span>{sides(n)}</span></label>)}</div></fieldset>
      <fieldset><legend>{f.size > 1 ? 'Teams' : 'Players'} at most</legend><div className="chips">{FIELDS.map(n => <label key={n}><input type="radio" name="ev-places" checked={f.places === n} disabled={n < taken} onChange={() => put({ places: n, least: String(Math.min(Number(f.least) || 2, n)) })} /><span>{n}</span></label>)}</div></fieldset>
      <label className="field text"><span>Starts</span><input type="datetime-local" value={f.at} min={forField(new Date())} max={forField(new Date(Date.now() + 90 * DAY))} onChange={x => put({ at: x.target.value })} required /></label>
      <label className="field text"><span>Call it off if fewer than this many {f.size > 1 ? 'teams' : 'players'} come</span><input type="number" inputMode="numeric" min={2} max={f.places} value={f.least} onChange={x => put({ least: x.target.value })} required /></label>
      <label className="field text"><span>Coins for {each}</span><input type="number" inputMode="numeric" min={taken ? e!.prize : 0} max={1000000} value={f.prize} onChange={x => put({ prize: x.target.value })} required /></label>
      <fieldset className="wide price" disabled={taken > 0}><legend>Price to enter, for each {who(1, f.size)}</legend>
        <div className="chips">{PRICES.map(n => <label key={n}><input type="radio" name="ev-fee" checked={!f.other && fee === n} onChange={() => put({ fee: String(n), other: false })} /><span>{n ? coins(n) : 'Free'}</span></label>)}<label><input type="radio" name="ev-fee" checked={f.other} onChange={() => put({ other: true })} /><span>Another price</span></label></div>
        {f.other && <label className="field text"><span>Coins to enter</span><input type="number" inputMode="numeric" min={0} max={10000000} value={f.fee} onChange={x => put({ fee: x.target.value })} required /></label>}
        <p>{fee ? `Players pay with coins they won here. ${coins(fee)} ${fee === 1 ? 'stands' : 'stand'} for ₦${amount(fee / PER_NAIRA)}, and only you see that.${f.size > 1 ? ' The captain pays once for the whole team.' : ''} The coins are used up and do not go into the prize. They come back to whoever leaves before the start, and to everybody if it is called off.` : 'Anybody can enter. Pick a price and players pay with coins they won here.'}</p>
        {fee > 0 && !f.kind && Number(f.prize) * f.size < fee && <p className="tell">The winner gets fewer coins than it costs to enter. Give a bigger prize, or lower the price.</p>}</fieldset>
      {(v.real || f.kind) && <fieldset className="wide" disabled={taken > 0}><legend>Real prize</legend><div className="chips">{KINDS.map(([k, n]) => <label key={k}><input type="radio" name="ev-kind" checked={f.kind === k} onChange={() => put({ kind: k })} /><span>{n}</span></label>)}</div></fieldset>}
      {f.kind && <label className="field text wide"><span>What does {each} get?</span><input value={f.gift} onChange={x => put({ gift: x.target.value })} placeholder={f.kind === 'cash' ? 'Like: ₦20,000' : f.kind === 'merch' ? 'Like: A GhostCup hoodie' : 'Like: A PS5 pad'} minLength={2} maxLength={80} autoComplete="off" disabled={taken > 0} required /></label>}
      <label className="field text wide"><span>A note for players, if you want one</span><textarea value={f.about} onChange={x => put({ about: x.target.value })} placeholder="Like: Be on time, no mods, and have fun." maxLength={400} rows={3} /></label>
      {taken > 0 && <p className="tell wide">{taken} {taken === 1 ? 'has' : 'have'} entered, so the game, what it is played on, the team size and the price to enter stay, and the prize can only go up.</p>}
      <div className="acts wide"><button className="cut" type="submit" disabled={busy}>{e ? 'Save the changes' : 'Put it on the site'}</button><button className="plain" type="button" onClick={onDone}>Never mind</button></div>
    </form>
  );
}

export function Events({ v, busy, act }: { v: OwnerView; busy: boolean; act: Act }) {
  const [open, setOpen] = useState<string | null>(null), [sure, setSure] = useState(''), [copied, setCopied] = useState(''), live = v.events.filter(e => e.status === 'open' || e.status === 'playing'), old = v.events.filter(e => !live.includes(e));
  const copy = (id: string) => navigator.clipboard?.writeText(`${location.origin}/events?event=${id}`).then(() => { setCopied(id); setTimeout(() => setCopied(''), 2500); }, () => {});
  const row = (e: Ev) => <li key={e.id}>
    <div className="what"><h3>{e.event}</h3>{e.stuck && <p className="wrong" role="alert">Something is wrong with this one and it cannot go on. Call it off, and everybody gets their coins back.</p>}<p>{playsOn(e)}, {sides(e.size)}. {clock(e.startsAt).replace(/^./, c => c.toUpperCase())}.</p><p>{e.gift ? `${e.gift}${e.prize ? ` and ${coins(e.prize)}` : ''}` : coins(e.prize)}{e.size > 1 ? ' for each player in the winning team' : ' for the winner'}.</p><p>{e.fee ? `${coins(e.fee)} to enter` : 'Free to enter'}.</p></div>
    <p className="how-many"><b>{e.taken} of {e.places}</b>{e.status === 'won' && e.winner ? `${e.winner.name} won` : `${who(e.places, e.size)}, ${STATE[e.status].toLowerCase()}`}</p>
    {(e.status === 'open' || e.status === 'playing') && <div className="acts">
      <button className="plain" type="button" onClick={() => copy(e.id)}>{copied === e.id ? 'Copied' : 'Copy the link'}</button>{e.status === 'open' && <button className="plain" type="button" onClick={() => setOpen(open === e.id ? null : e.id)}>Change it</button>}
      <button className="plain" type="button" disabled={busy} onClick={() => (sure === e.id ? act(() => api(`owner/events/${e.id}`, undefined, 'DELETE')).then(() => { setSure(''); tell(); }) : setSure(e.id))}>{sure === e.id ? 'Yes, call it off for everybody' : 'Call it off'}</button></div>}
    {open === e.id && e.status === 'open' && <Form v={v} e={e} busy={busy} act={act} onDone={() => setOpen(null)} />}</li>;
  return (
    <section className="sheet"><h2>Events</h2>
      <p>An event is a cup of your own, with a name, a time, a prize and a price to enter, or none. It shows on the Events page and the home page. It starts at its time. Everybody in it has to press I&rsquo;m here on the Play screen in the last {HERE_MINUTES} minutes, and whoever does not is left out. If too few are there it is called off by itself, and they see that on their Play screen. Whoever paid and does not get to play gets their coins back.</p>
      {live.length > 0 && <ul className="events">{live.map(row)}</ul>}
      {open === 'new' ? <Form v={v} e={null} busy={busy} act={act} onDone={() => setOpen(null)} /> : <div className="acts"><button className="cut" type="button" onClick={() => setOpen('new')}>Make an event</button></div>}
      {old.length > 0 && <details><summary>{old.length} that {old.length === 1 ? 'is' : 'are'} over</summary><ul className="events">{old.map(row)}</ul></details>}
    </section>
  );
}

// Real prizes somebody won. The site cannot send them, so the owner does it and then says so here
// Somebody says a place or a prize is theirs: the code on their ticket says whose it is.
export function Check() {
  const [code, setCode] = useState(''), [t, setT] = useState<TicketView | null>(null), [wrong, setWrong] = useState('');
  const look = async (e: React.FormEvent) => { e.preventDefault(); setWrong(''); setT(null); try { setT(await api<TicketView>('owner/tickets', { code })); } catch (x) { setWrong(said(x)); } };
  return (
    <section className="sheet"><h2>Check a ticket</h2>
      <p>Everybody who enters a cup or an event gets a ticket with a code of their own. Type the code to see whose place it is.</p>
      <form className="check" onSubmit={look}><label className="field text"><span>Code</span><input value={code} onChange={e => { setCode(e.target.value); setT(null); setWrong(''); }} placeholder="Like: K7QM 4XRT" maxLength={12} autoComplete="off" autoCapitalize="characters" spellCheck={false} required /></label><button className="cut" type="submit">Check it</button></form>
      {wrong && <p className="wrong" role="alert">{wrong}</p>}
      {t && <div role="status"><Ticket t={t} /><p className="right">This place belongs to {t.name}{t.team ? `, who plays for ${t.team}` : ''}. They got it {clock(t.at)}.</p></div>}
    </section>
  );
}

export function Give({ v, busy, act, real, onEmail }: { v: OwnerView; busy: boolean; act: Act; real: Record<string, string>; onEmail: (id: string) => void }) {
  const left = v.give.filter(g => !g.given).length; if (!v.give.length) return null;
  return (
    <section className="sheet"><h2>{left ? `${left} ${left === 1 ? 'prize' : 'prizes'} to hand over` : 'Every prize is handed over'}</h2><p>GhostCup does not send money or parcels. Write to the winner at their email, give them the prize, then mark it here.</p>
      <ul className="events">{v.give.map(g => <li key={g.id}><div className="what"><h3>{g.gift}</h3><p>{g.event}, won {clock(g.at)}.{g.to.length > 1 ? ' Each of them gets one.' : ''}</p>
        {g.to.map(p => <p key={p.id}><b>{p.name}</b> {real[p.id] ? <span className="real">{real[p.id]}</span> : <button className="plain" type="button" disabled={busy} onClick={() => onEmail(p.id)}>Show the email</button>}</p>)}</div>
        <p className="how-many"><b>{g.given ? 'Given' : 'Not yet'}</b>{g.given ? clock(g.given) : 'waiting for you'}</p>
        <div className="acts"><button className={g.given ? 'plain' : 'cut'} type="button" disabled={busy} onClick={() => act(() => api(`owner/events/${g.id}`, { given: !g.given }))}>{g.given ? 'That was a mistake' : 'I gave it to them'}</button></div></li>)}</ul></section>
  );
}

export function Shelf({ v, busy, act }: { v: OwnerView; busy: boolean; act: Act }) {
  const none = { name: '', rule: '', team: '' }, [f, setF] = useState<typeof none | null>(null), on = v.games.filter(g => g.builtin && !g.hidden).length;
  const add = async () => { if (await act(() => api('owner/games', f!))) { tell(); setF(null); } };
  return (
    <section className="sheet"><h2>Games</h2><p>The first {GAMES.length} have evening cups and a leaderboard. A game you add can be picked for events, friend matches and teams. Hiding a game stops anything new in it. Matches that are already on can finish.</p>
      <ul className="games-on">{v.games.map(g => <li key={g.name} className={g.hidden ? 'hidden' : ''}><b>{g.name}</b><span>{g.rule}</span><span>{g.hidden ? 'Hidden' : 'On the site'}</span><button className="plain" type="button" disabled={busy || (g.builtin && !g.hidden && on < 2)} onClick={() => act(() => api('owner/games', { name: g.name, hidden: !g.hidden }, 'PUT')).then(tell)}>{g.hidden ? 'Show it' : 'Hide it'}</button></li>)}</ul>
      {f ? <form className="make" onSubmit={e => { e.preventDefault(); add(); }}>
        <label className="field text wide"><span>Name of the game</span><input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="Like: Chess" minLength={2} maxLength={30} autoComplete="off" required /></label>
        <label className="field text"><span>How a match is won</span><input value={f.rule} onChange={e => setF({ ...f, rule: e.target.value })} placeholder="Like: One game, ten minutes each." minLength={5} maxLength={80} autoComplete="off" required /></label>
        <label className="field text"><span>And between teams, if it is different</span><input value={f.team} onChange={e => setF({ ...f, team: e.target.value })} maxLength={80} autoComplete="off" /></label>
        <div className="acts wide"><button className="cut" type="submit" disabled={busy}>Add the game</button><button className="plain" type="button" onClick={() => setF(null)}>Never mind</button></div></form>
        : <div className="acts"><button className="cut" type="button" onClick={() => setF(none)}>Add a game</button></div>}
    </section>
  );
}

export function Prizes({ v, busy, act }: { v: OwnerView; busy: boolean; act: Act }) {
  const [n, setN] = useState<string | null>(null), [sure, setSure] = useState(false), set = (x: object) => act(() => api('owner/prizes', x, 'PUT')).then(ok => { if (ok) { setN(null); setSure(false); tell(); } });
  return (
    <section className="sheet"><h2>Prizes</h2>
      <form className="make" onSubmit={e => { e.preventDefault(); set({ prize: n }); }}><label className="field text"><span>Coins for winning an evening cup</span><input type="number" inputMode="numeric" min={1} max={1000000} value={n ?? v.prize} onChange={e => setN(e.target.value)} required /></label>
        <div className="acts low"><button className="cut" type="submit" disabled={busy || n === null || Number(n) === v.prize}>Save</button><p>Cups somebody has already entered keep their {amount(v.prize) === amount(Number(n ?? v.prize)) ? 'prize' : 'old prize'}.</p></div></form>
      <div className="real-ones"><h3>Real prizes are {v.real ? 'on' : 'off'}</h3>
        {v.real ? <p>You can give an event money, merch or a gadget as its prize. You hand it over yourself. Only people with an account can enter those events, and never you.</p>
          : <><p>When this is on, an event can have money, merch or a gadget as its prize. Before you turn it on:</p><ol><li>Ask a Nigerian gaming lawyer if you may run it.</li><li>Read the tournament rules of the game&rsquo;s maker. Some only allow small prizes, or ask for a licence.</li><li>Have the prize ready. You give it to the winner yourself, because the site does not pay anybody.</li></ol></>}
        <div className="acts">{v.real ? <button className="cut dark" type="button" disabled={busy} onClick={() => set({ real: false })}>Turn real prizes off</button> : sure ? <><button className="cut" type="button" disabled={busy} onClick={() => set({ real: true })}>I have done all three, turn it on</button><button className="plain" type="button" onClick={() => setSure(false)}>Not yet</button></> : <button className="cut dark" type="button" onClick={() => setSure(true)}>Turn real prizes on</button>}</div></div>
    </section>
  );
}
