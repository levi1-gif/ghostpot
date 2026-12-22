'use client';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { pace } from '../lib/pace';
import { FIGHTERS } from '../lib/data';
import { EYES, fromCode, ownLook } from '../lib/look';
import { api, next, said, type Me } from '../lib/me';
import { pageFor } from '../lib/names';
import type { ChatView } from '../lib/views';
import { Mask } from './Eyes';
import Gift, { GiftArt, giftName } from './Gift';

// Talking next to the big screen. Everybody reads, accounts write. It asks for new lines every four seconds while the page is in front and people are talking, slower while they are not (lib/pace.ts).
// gifts: the two sides, when somebody can send them one.
export default function Talk({ match, who, gifts }: { match: string; who: Me | null | undefined; gifts: { key: string; name: string }[] }) {
  const [giving, setGiving] = useState(false);
  const [now, setNow] = useState<ChatView | null>(null), [text, setText] = useState(''), [busy, setBusy] = useState(false), [wrong, setWrong] = useState(''), list = useRef<HTMLOListElement>(null), low = useRef(true);
  const read = useCallback(() => api<ChatView>(`matches/${match}/chat`).then(c => { setNow(c); return c; }, () => null), [match]);
  useEffect(() => {
    setNow(null); low.current = true; read();
    return pace(read, 4000, 15000);
  }, [read]);
  const lines = now?.lines ?? [], last = lines.length ? `${lines.at(-1)!.gift ? 'g' : ''}${lines.at(-1)!.id}` : '';
  // the newest line stays in view, unless somebody has scrolled up to read
  useLayoutEffect(() => { const l = list.current; if (l && low.current) l.scrollTop = l.scrollHeight; }, [last]);
  const act = async (work: () => Promise<ChatView>) => { if (busy) return false; setBusy(true); setWrong(''); try { setNow(await work()); return true; } catch (e) { setWrong(said(e)); return false; } finally { setBusy(false); } };

  return (
    <section className="talk" aria-label="Talk about this match">
      <ol ref={list} role="log" tabIndex={0} aria-label="What people are saying" onScroll={e => { const l = e.currentTarget; low.current = l.scrollHeight - l.scrollTop - l.clientHeight < 40; }}>
        {now && !lines.length && <li className="nobody">{now.open ? 'Nobody has said anything yet.' : 'Nobody said anything here.'}</li>}
        {lines.map(l => { const look = fromCode(l.look) ?? ownLook(0), eye = EYES[look.eye].c; return l.gift ? <li key={`g${l.id}`} className="given"><GiftArt coins={l.gift.coins} /><p><a href={pageFor(l.name)} style={{ color: eye }}>{l.name}</a> <span>sent {l.gift.to} {giftName(l.gift.coins)}</span></p></li> : <li key={l.id}>
          <Mask finish={FIGHTERS[look.mask].mask} eye={eye} />
          <p><a href={pageFor(l.name)} style={{ color: eye }}>{l.name}</a>{l.side && <> <em>Playing</em></>} <span>{l.text}</span></p>
          {l.remove && <button type="button" aria-label={`Remove: ${l.text}`} disabled={busy} onClick={() => act(() => api(`matches/${match}/chat`, { line: l.id }, 'DELETE'))}>&times;</button>}</li>; })}
      </ol>
      {wrong && <p className="wrong" role="alert">{wrong}</p>}
      {giving && gifts.length > 0 && <Gift to={gifts} onSend={async (side, coins) => { low.current = true; setNow(await api<ChatView>(`matches/${match}/gift`, { side, coins })); }} />}
      {gifts.length > 0 && now?.open && who?.kind === 'account' && !gifts.some(g => g.name === who.name) && <button className="giver" type="button" aria-expanded={giving} onClick={() => setGiving(!giving)}>{giving ? 'Close' : 'Send a gift'}</button>}
      {now && (!now.open ? <p className="read-on">This match is over, so you can only read.</p>
        : !who || who.kind === 'guest' ? <p className="read-on">{who ? 'Guests can read along.' : 'Everybody can read along.'} <a href="/enter" onClick={() => next.set('/watch')}>{who ? 'Make an account to talk' : 'Sign in to talk'}</a></p>
        : <form onSubmit={async e => { e.preventDefault(); low.current = true; if (await act(() => api(`matches/${match}/chat`, { text }))) setText(''); }}>
            <input type="text" aria-label="Say something" placeholder="Say something" value={text} onChange={e => setText(e.target.value)} maxLength={200} autoComplete="off" enterKeyHint="send" required /><button type="submit" disabled={busy || !text.trim()}>Send</button></form>)}
    </section>
  );
}
