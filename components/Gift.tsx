'use client';
import { useEffect, useRef, useState } from 'react';
import { gsap, MOVE } from '../lib/motion';
import { FIGHTERS, GIFTS, amount } from '../lib/data';
import { api, said } from '../lib/me';
import type { GiftPurse, WalletView } from '../lib/views';
import { Mask } from './Eyes';

// What a gift looks like: one coin, a handful, or a mask.
export function GiftArt({ coins }: { coins: number }) {
  const g = GIFTS.find(x => x.coins === coins) ?? GIFTS[0];
  return g.mask ? <Mask finish={g.mask} eye={FIGHTERS.find(f => f.mask === g.mask)!.eye} mood="happy" /> : <span className={g.coins > 10 ? 'token few' : 'token'} aria-hidden="true"><i /><i /><i /></span>;
}
export const giftName = (coins: number) => (GIFTS.find(x => x.coins === coins)?.name ?? `${amount(coins)} gift coins`).toLowerCase().replace(/^(bone|gold)/, 'a $1');

// Picking a gift and sending it. to: who can get it, one or both sides of a match.
export default function Gift({ to, onSend }: { to: { key: string; name: string }[]; onSend: (key: string, coins: number) => Promise<void> }) {
  const [who, setWho] = useState(to[0].key), [n, setN] = useState(GIFTS[1].coins), [purse, setPurse] = useState<GiftPurse | null>(null), [busy, setBusy] = useState(false), [note, setNote] = useState(''), [wrong, setWrong] = useState(''), el = useRef<HTMLFormElement>(null);
  const look = () => api<WalletView>('wallet').then(w => setPurse(w.gifts), e => setWrong(said(e)));
  useEffect(() => { look(); }, []);
  const go = async (work: () => Promise<unknown>, done = '') => { if (busy) return; setBusy(true); setWrong(''); setNote(''); try { await work(); setNote(done); } catch (e) { setWrong(said(e)); } finally { await look(); setBusy(false); } };
  const name = to.find(t => t.key === who)?.name ?? to[0].name, short = !!purse && purse.send < n;
  const send = () => go(async () => {
    await onSend(who, n);
    // the gift leaps off its tile
    const art = el.current?.querySelector('label:has(:checked) .art > *'); if (art && matchMedia(MOVE).matches) gsap.timeline().to(art, { y: -54, scale: 1.35, rotation: 12, autoAlpha: 0, duration: 0.5, ease: 'power2.in' }).set(art, { y: 18, scale: 0.6, rotation: 0 }).to(art, { y: 0, scale: 1, autoAlpha: 1, duration: 0.5, ease: 'back.out(2)' });
  }, `${name} has it.`);
  return (
    <form ref={el} className="gift" onSubmit={e => { e.preventDefault(); if (!short) send(); }}>
      {to.length > 1 && <div className="chips" role="group" aria-label="Who gets it">{to.map(t => <label key={t.key}><input type="radio" name="to" checked={who === t.key} onChange={() => setWho(t.key)} /><span>{t.name}</span></label>)}</div>}
      <div className="gifts" role="group" aria-label="Pick a gift">{GIFTS.map(g => <label key={g.coins}><input type="radio" name="gift" checked={n === g.coins} onChange={() => setN(g.coins)} /><span className="art"><GiftArt coins={g.coins} /></span><b>{g.name}</b><span>{g.coins}</span></label>)}</div>
      {wrong && <p className="wrong" role="alert">{wrong}</p>}
      <div className="acts">{short ? <button className="cut" type="button" disabled={busy} onClick={() => go(() => api('gifts/test', {}))}>Get 1,000 test coins</button> : <button className="cut" type="submit" disabled={busy || !purse}>Send to {name}</button>}<p role="status">{note || (purse ? `You have ${amount(purse.send)} gift coins.` : '')}</p></div>
      {purse?.test && <small>These are test coins, and gifts only work on this computer for now. They open when people can pay.</small>}
    </form>
  );
}
