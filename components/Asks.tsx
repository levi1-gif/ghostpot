'use client';
import { useEffect, useState } from 'react';
import { air, canShare, goOnAir, kit, offAir, speak } from '../lib/air';
import { clock, forField, soon, wantLive } from '../lib/me';
import { amount } from '../lib/data';
import { pageOf } from '../lib/stream';
import type { MatchView } from '../lib/views';

// The small questions a match can ask: when, where is it streamed, and what is the proof.
const DAY = 864e5;

// Choosing a time for a free match, before the invite is made.
export function WhenToPlay({ at, onAt }: { at: string; onAt: (v: string) => void }) {
  const [own, setOwn] = useState(!!at);
  return (
    <fieldset className="when"><legend>When</legend><div className="chips nums"><label><input type="radio" name="when" checked={!own} onChange={() => { setOwn(false); onAt(''); }} /><span>Now</span></label><label><input type="radio" name="when" checked={own} onChange={() => { setOwn(true); onAt(forField(soon())); }} /><span>Pick a time</span></label></div>
      {own && <input className="time" type="datetime-local" aria-label="Day and time" value={at} min={forField(new Date())} max={forField(new Date(Date.now() + 14 * DAY))} onChange={e => onAt(e.target.value)} required />}</fieldset>
  );
}

// Moving a match that already has two players. The old time stands until the other one agrees.
export function Field({ m, busy, onAsk }: { m: MatchView; busy: boolean; onAsk: (w: object) => Promise<boolean> }) {
  const [open, setOpen] = useState(false), [at, setAt] = useState('');
  if (!m.them || m.them.practice) return null;
  if (m.asked && !m.asked.mine && !open) return <p className="asks"><span>{m.them.name} wants to play {clock(m.asked.at)}.</span> <button type="button" disabled={busy} onClick={() => onAsk({ agree: true })}>Agree</button> <button type="button" disabled={busy} onClick={() => { setAt(forField(new Date(m.asked!.at))); setOpen(true); }}>Another time</button> <button type="button" disabled={busy} onClick={() => onAsk({})}>No</button></p>;
  if (open) return (
    <form className="asks" onSubmit={async e => { e.preventDefault(); if (await onAsk({ at: new Date(at).toISOString() })) setOpen(false); }}>
      <input className="time" type="datetime-local" aria-label="Day and time" value={at} min={forField(new Date())} max={forField(new Date(m.until ?? Date.now() + 14 * DAY))} onChange={e => setAt(e.target.value)} required /> <button type="submit" disabled={busy}>Ask {m.them.name}</button> <button type="button" onClick={() => setOpen(false)}>Never mind</button>
    </form>
  );
  return <p className="asks"><span>{m.asked ? `Waiting for ${m.them.name} to agree to ${clock(m.asked.at)}.` : m.playAt ? `You both agreed to play ${clock(m.playAt)}.` : 'Not now?'}</span> <button type="button" onClick={() => { setAt(forField(m.playAt ? new Date(m.playAt) : soon())); setOpen(true); }}>{m.playAt || m.asked ? 'Change the time' : 'Set a time'}</button></p>;
}

// How the other player finds you inside the game. Only they see it, and only while the match is on.
// on: what it is played on, a place in DEVICES
export function Tag({ game, value, team = false, on = 0, onValue }: { game: string; value: string; team?: boolean; on?: number; onValue: (v: string) => void }) {
  return <label className="known"><span>Your {game} name or ID{on === 1 ? ' on your phone' : on ? ' on your console or PC, and which one it is' : ', and what you play on'}</span><input className="time" type="text" value={value} onChange={e => onValue(e.target.value)} placeholder={on === 1 ? 'Like: Danfo10' : 'Like: Danfo10, PS5'} maxLength={40} autoComplete="off" spellCheck={false} required /><small>{team ? 'Your team sees this, and so does the team you play, until the match is over.' : 'Only the player you are matched with sees this, until the match is over.'} Use one without your real name.</small></label>;
}
export function MyTag({ game, value, busy, onSave }: { game: string; value: string; busy: boolean; onSave: (v: string) => Promise<boolean> }) {
  const [open, setOpen] = useState(false), [v, setV] = useState('');
  if (!open) return <p className="asks"><span>They see you as <b>{value || 'nothing yet'}</b> in {game}.</span> <button type="button" onClick={() => { setV(value); setOpen(true); }}>Change it</button></p>;
  return <form className="asks" onSubmit={async e => { e.preventDefault(); if (await onSave(v)) setOpen(false); }}><input type="text" aria-label={`Your ${game} name or ID, and what you play on`} value={v} onChange={e => setV(e.target.value)} maxLength={40} autoComplete="off" spellCheck={false} required /> <button type="submit" disabled={busy}>Save</button> <button type="button" onClick={() => setOpen(false)}>Never mind</button></form>;
}

// Showing your match on the Watch page. The video stays on your own channel.
// The red line that stays on the Play screen while your own screen is being sent.
export function OnAir({ busy, gifts = 0, act }: { busy: boolean; gifts?: number; act: (work: () => Promise<unknown>) => Promise<boolean> }) {
  const a = air.use(); if (!a) return null;
  if (!a.on) return <p className="asks onair" role="status"><span>Starting your stream.</span></p>;
  return <p className="asks onair"><b className="live">Live</b><span role="status">{a.watching ? `${a.watching} watching` : 'Nobody is watching yet'}.{gifts ? ` They have sent you ${amount(gifts)} gift coins.` : ''}</span> <button type="button" aria-pressed={a.voice} disabled={busy} onClick={() => act(() => speak(!a.voice))}>{a.voice ? 'Turn your microphone off' : 'Let them hear you'}</button> <button type="button" disabled={busy} onClick={() => act(offAir)}>Stop</button></p>;
}
export function GoLive({ m, guest, busy, here, act, onLink }: { m: MatchView; guest: boolean; busy: boolean; here: boolean; act: (work: () => Promise<unknown>) => Promise<boolean>; onLink: (link: string | null) => Promise<boolean> }) {
  const [open, setOpen] = useState(false), [link, setLink] = useState(''), on = air.use(), share = here && canShare();
  useEffect(() => { if (wantLive.get() && m.them && !m.live) { wantLive.set(null); setOpen(true); if (share && !guest) kit().catch(() => {}); } }, [m.id, m.them, m.live, share, guest]);
  if (m.them?.practice) return null;
  if (on?.match === m.id) return <OnAir busy={busy} gifts={m.gifts} act={act} />;
  if (m.live && m.live.site !== 'ghostcup') return <p className="asks"><span>You are on the <a href="/watch">Watch page</a>, from <a href={pageOf(m.live)} target="_blank" rel="noreferrer">your {m.live.site === 'youtube' ? 'YouTube video' : 'Twitch channel'}</a>.</span> <button type="button" disabled={busy} onClick={() => onLink(null)}>Take it down</button></p>;
  if (!open) return <div className="go-live"><p><b>Let people watch this match</b><span>{share ? 'Share the window your game is in. It plays on the Watch page while you play.' : 'Stream it on YouTube or Twitch, add the link here, and it plays on the Watch page.'}</span></p><button className="cut dark" type="button" onClick={() => { setOpen(true); if (share && !guest) kit().catch(() => {}); }}>{share ? 'Go live' : 'Add my stream'}</button></div>;
  if (guest) return <p className="asks"><span>You need an account to go live. Guests can watch.</span> <a href="/enter">Make an account</a></p>;
  return (
    <form className="asks" onSubmit={async e => { e.preventDefault(); if (await onLink(link)) setOpen(false); }}>
      {share && <div className="share"><p>Pick the window your game is in, and tick the box that shares its sound. <b>Everybody sees all of it</b>, so close anything with your real name on it.</p><button className="cut" type="button" disabled={busy} onClick={() => act(async () => { if (await goOnAir(m.id)) setOpen(false); })}>Share my screen</button></div>}
      <label><span>{share ? 'On a phone or console? Go' : 'Go'} live on YouTube or Twitch, then paste the link. People see the name of that channel, so use one without your real name.</span></label><input type="text" aria-label="Link to your stream" inputMode="url" value={link} onChange={e => setLink(e.target.value)} placeholder="youtube.com/live/ or twitch.tv/" autoComplete="off" spellCheck={false} required /> <button type="submit" disabled={busy}>{share ? 'Show this link' : 'Go live'}</button> <button type="button" onClick={() => setOpen(false)}>Never mind</button>
    </form>
  );
}

// Makes a phone's huge picture small enough to send, and drops everything hidden in the file, like where it was taken.
async function small(f: File): Promise<Blob | null> {
  const b = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height); b.close();
  for (const q of [0.82, 0.6, 0.4]) { const out = await new Promise<Blob | null>(ok => c.toBlob(ok, 'image/jpeg', q)); if (out && out.size < 850 * 1024) return out; }
  return null;
}

// The score screen is a picture. A recording is a link, or a picture of it that shows the code and the score.
export function Proof({ kind, done, sample, busy, onSend, onWrong }: { kind: 'score' | 'recording'; done: boolean; sample: boolean; busy: boolean; onSend: (body: object | Blob, kind: string) => Promise<boolean>; onWrong: (w: string) => void }) {
  const [link, setLink] = useState(''), [name, setName] = useState('');
  const add = async (f: File | undefined) => {
    if (!f) return;
    const b = await small(f).catch(() => null);
    if (!b) return onWrong('We could not open that picture. Try a screenshot.');
    if (await onSend(b, kind)) setName(f.name);
  };
  return (
    <div className={`proof ${kind}`}>
      {kind === 'recording' && <form onSubmit={e => { e.preventDefault(); onSend({ link }, kind); }}><label><span>Link to your recording</span><input type="url" value={link} onChange={e => setLink(e.target.value)} placeholder="https://" required /></label><button className="cut" type="submit" disabled={busy}>Send to the referee</button></form>}
      <label className={`add ${done ? 'has' : ''}`}><input type="file" accept="image/*" disabled={busy} onChange={e => { add(e.target.files?.[0]); e.target.value = ''; }} /><span>{done ? `Added${name ? `: ${name}` : ''}` : kind === 'score' ? 'Add the score screen' : 'Or add a picture of it'}</span></label>
      {sample && !done && <button className="plain" type="button" disabled={busy} onClick={() => onSend({ sample: true }, kind)}>Use a sample</button>}
    </div>
  );
}
