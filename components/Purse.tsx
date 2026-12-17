'use client';
import { useEffect, useRef, useState } from 'react';
import { ENTRY, GAMES, naira } from '../lib/data';
import { api, said } from '../lib/me';
import type { WalletView } from '../lib/views';

const WHAT: Record<string, string> = { welcome: 'Your first test naira', entry: 'Cup entry', refund: 'Entry given back', prize: 'Cup won', 'top up': 'Topped up', 'cash out': 'Cashed out' };

// What you have, and every time it moved.
export default function Purse({ onShut }: { onShut: () => void }) {
  const box = useRef<HTMLDialogElement>(null), [w, setW] = useState<WalletView | null>(null), [wrong, setWrong] = useState(''), [busy, setBusy] = useState(false), [out, setOut] = useState(0);
  useEffect(() => { box.current!.showModal(); api<WalletView>('wallet').then(setW, e => setWrong(said(e))); }, []);
  const act = async (work: () => Promise<unknown>) => { setBusy(true); setWrong(''); try { await work(); setW(await api<WalletView>('wallet')); } catch (e) { setWrong(said(e)); } finally { setBusy(false); } };
  return (
    <dialog ref={box} className="facing purse" aria-label="Your test money" onClose={onShut} onClick={e => e.target === box.current && box.current.close()}>
      <div className="sheet">
        <h2>Your test money</h2>
        <p className="total">{w ? naira(w.balance) : naira(0)}</p>
        <p>{out ? `${naira(out)} is out. In the real version it would be on its way to your bank now. We never ask for bank details here.` : 'It works like real money on GhostPot, but it is not worth anything outside it.'}</p>
        {w && w.lines.length > 0 && <ul>{w.lines.map((l, i) => <li key={i}><span>{WHAT[l.what] ?? l.what}{l.game !== null ? `, ${GAMES[l.game].name}` : ''}</span><b className={l.naira > 0 ? 'in' : ''}>{l.naira > 0 ? '+' : '-'}{naira(Math.abs(l.naira))}</b></li>)}</ul>}
        {wrong && <p className="wrong" role="alert">{wrong}</p>}
        <div className="acts">
          {w?.canTopUp ? <button className="cut" type="button" disabled={busy} onClick={() => { setOut(0); act(() => api('wallet/topup', {})); }}>Top up for free</button>
            : <button className="cut" type="button" disabled={busy || !w || w.balance <= 0} onClick={() => act(async () => setOut((await api<{ naira: number }>('wallet/withdraw', {})).naira))}>Cash out</button>}
          <button className="plain" type="button" onClick={() => box.current?.close()}>Close</button>
          {w?.canTopUp && <span className="tip">You need {naira(ENTRY)} to enter a cup.</span>}
        </div>
      </div>
    </dialog>
  );
}
