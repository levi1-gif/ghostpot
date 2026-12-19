'use client';
import { useEffect, useRef, useState } from 'react';
import { ENTRY, GAMES, START, amount, coins } from '../lib/data';
import { api, said } from '../lib/me';
import type { WalletView } from '../lib/views';

const WHAT: Record<string, string> = { welcome: 'Your first coins', entry: 'Cup entry', refund: 'Entry given back', prize: 'Cup won', 'top up': 'Free coins', 'cash out': 'Taken out', back: 'Coins put in', 'back won': 'Coins given back', 'back refund': 'Coins given back' };

// The coins you have, and every time they moved.
export default function Purse({ onShut }: { onShut: () => void }) {
  const box = useRef<HTMLDialogElement>(null), [w, setW] = useState<WalletView | null>(null), [wrong, setWrong] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { box.current!.showModal(); api<WalletView>('wallet').then(setW, e => setWrong(said(e))); }, []);
  const more = async () => { setBusy(true); setWrong(''); try { await api('wallet/topup', {}); setW(await api<WalletView>('wallet')); } catch (e) { setWrong(said(e)); } finally { setBusy(false); } };
  return (
    <dialog ref={box} className="facing purse" aria-label="Your coins" onClose={onShut} onClick={e => e.target === box.current && box.current.close()}>
      <div className="sheet">
        <h2>Your coins</h2>
        <p className="total">{amount(w?.balance ?? 0)}</p>
        <p>{w?.canTopUp ? `You need ${coins(ENTRY)} to enter a cup. Here are ${amount(START)} more, for free.` : 'Coins are for playing. Nobody can buy them, and they cannot be turned into money.'}</p>
        {w && w.lines.length > 0 && <ul>{w.lines.map((l, i) => <li key={i}><span>{WHAT[l.what] ?? l.what}{l.game !== null ? `, ${GAMES[l.game].name}` : ''}</span><b className={l.coins > 0 ? 'in' : ''}>{l.coins > 0 ? '+' : '-'}{amount(Math.abs(l.coins))}</b></li>)}</ul>}
        {w?.gifts && <p className="tell">Gift coins are kept apart from these. You have {amount(w.gifts.send)} to send, and people have sent you {amount(w.gifts.earned)}.</p>}
        {wrong && <p className="wrong" role="alert">{wrong}</p>}
        <div className="acts">
          {w?.canTopUp && <button className="cut" type="button" disabled={busy} onClick={more}>Get free coins</button>}
          <button className="plain" type="button" onClick={() => box.current?.close()}>Close</button>
        </div>
      </div>
    </dialog>
  );
}
