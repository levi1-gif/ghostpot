'use client';
import { useEffect, useRef, useState } from 'react';
import { gsap, useGSAP, MOVE } from '../lib/motion';
import { HERE_MINUTES, dayIn, entryOf, gameName, playsOn, sides } from '../lib/data';
import { EYES, fromCode, ownLook } from '../lib/look';
import { clock, startsAt } from '../lib/me';
import type { CupView, TicketView } from '../lib/views';
import { Painting, prizeOf } from './Nights';
import Portrait from './Portrait';

export const inTwo = (code: string) => `${code.slice(0, 4)} ${code.slice(4)}`;
export const cupName = (c: Pick<CupView, 'event' | 'game' | 'title'>) => c.event ?? `${gameName(c.game, c.title)} cup`;
export const STATE = { in: 'You are in', out: 'Played', won: 'Won', off: 'Called off' } as const;

// The bars on a ticket are a real barcode, Code 39, so any scanner reads the code from them.
// A letter is five bars with two wide ones, and one wide gap that says which group of ten it is in.
const TENS = ['1234567890', 'ABCDEFGHIJ', 'KLMNOPQRST', 'UVWXYZ-. *'], WIDE = ['10001', '01001', '11000', '00101', '10100', '01100', '00011', '10010', '01010', '00110'];
function bars(code: string) {
  let x = 0; const out: [number, number][] = [];
  for (const c of `*${code}*`) {
    const ten = TENS.findIndex(t => t.includes(c)), at = TENS[ten].indexOf(c), gap = [1, 2, 3, 0][ten];
    [...WIDE[at]].forEach((w, i) => { const n = w === '1' ? 3 : 1; out.push([x, n]); x += n + (i < 4 && i === gap ? 3 : 1); });
  }
  return { d: out.map(([a, n]) => `M${a} 0h${n}v10h-${n}z`).join(''), w: x - 1 };
}

// A place in a cup, on paper: what you play on the big half, and who you are with your code on the stub.
export default function Ticket({ t, hide = false }: { t: TicketView; hide?: boolean }) {
  const { cup: c } = t, look = fromCode(t.look) ?? ownLook(0), b = bars(t.code);
  const facts: [string, string][] = [['Game', `${playsOn(c)}, ${sides(c.size)}`], ['Starts', c.event ? clock(c.startsAt) : c.status === 'open' ? startsAt(c) : dayIn(c.day)], [c.size > 1 ? 'Each winner gets' : 'Winner gets', prizeOf(c)], [c.fee && c.size > 1 ? 'Entry per team' : 'Entry', entryOf(c.fee)]];
  return (
    <article className={t.state === 'off' || t.state === 'out' ? 'tix used' : 'tix'} aria-label={`Ticket for ${cupName(c)}`} style={{ ['--eye' as string]: EYES[look.eye].c }}>
      <div className="tix-art"><Painting e={c} sizes="(max-width: 599px) 160vw, 900px" />
        <small>Ticket</small><h3>{cupName(c)}</h3>
        <dl>{facts.map(([k, x]) => <div key={k}><dt>{k}</dt><dd>{x}</dd></div>)}</dl></div>
      <div className="tix-stub"><Portrait look={look} />
        <p><b>{t.name}</b>{t.team && <span>{t.team}</span>}</p>
        <p className="tix-code"><small>Your code</small><code>{hide ? '•••• ••••' : inTwo(t.code)}</code></p>
        {!hide && <svg className="tix-bars" viewBox={`0 0 ${b.w} 10`} preserveAspectRatio="none" aria-hidden="true"><path d={b.d} /></svg>}</div>
      {t.state !== 'in' && <b className="stamp">{STATE[t.state]}</b>}
    </article>
  );
}

// The ticket on its own, over the page. fresh: they have just got it, so it is handed to them
const ANY = 'ABCDEFGHJKMNPQRTUVWXY346789';
export function Pass({ t, fresh, onShut }: { t: TicketView; fresh: boolean; onShut: () => void }) {
  const box = useRef<HTMLDialogElement>(null), [copied, setCopied] = useState(false);
  useEffect(() => { if (!box.current!.open) box.current!.showModal(); }, []);
  useGSAP(() => {
    if (!matchMedia(MOVE).matches) return;
    // it swings up out of the dark like the cards on the first page, and the code settles letter by letter
    const code = box.current!.querySelector('code')!, n = { v: 0 }, end = inTwo(t.code);
    gsap.timeline().fromTo('.tix', { y: 220, rotationX: -58, rotationZ: -5, autoAlpha: 0, transformPerspective: 1100, transformOrigin: '50% 100%' }, { y: 0, rotationX: 0, rotationZ: 0, autoAlpha: 1, transformPerspective: 1100, duration: fresh ? 1.05 : 0.6, ease: 'expo.out', clearProps: 'transform,opacity,visibility' }, 0.05)
      .from('.tix-bars', { scaleX: 0, transformOrigin: '0 50%', duration: 0.6, ease: 'power3.inOut' }, 0.45)
      .to(n, { v: end.length, duration: fresh ? 0.9 : 0.45, ease: 'none', onUpdate: () => { code.textContent = [...end].map((c, i) => (i < n.v || c === ' ' ? c : ANY[Math.floor(Math.random() * ANY.length)])).join(''); }, onComplete: () => { code.textContent = end; } }, 0.3)
      .from('.pass-say > *', { y: 22, autoAlpha: 0, duration: 0.45, stagger: 0.05, ease: 'power3.out' }, 0.4);
  }, { scope: box });
  const shut = () => box.current?.close();
  return (
    <dialog ref={box} className="facing passes" aria-label="Your ticket" onClose={onShut} onClick={e => e.target === box.current && shut()}>
      <Ticket t={t} />
      <div className="sheet pass-say">
        <h2>{fresh ? 'You have a place' : 'Your ticket'}</h2>
        {fresh && t.cup.status === 'open' && <p className="tell">Be on the Play screen in the {HERE_MINUTES} minutes before it starts, and {t.cup.size > 1 ? 'your captain has to press' : 'press'} I&rsquo;m here. Without that, the place is gone.</p>}
        <p>The code belongs to you. Keep it to yourself. GhostCup can check it if anybody ever asks whose place this is.</p>
        <div className="acts"><a className="cut" href={`/cup/${t.cup.id}`}>{t.cup.status === 'open' ? 'See who is in' : 'See who plays who'}</a>
          <button className="cut dark" type="button" onClick={() => navigator.clipboard?.writeText(t.code).then(() => setCopied(true), () => {})}>{copied ? 'Copied' : 'Copy the code'}</button>
          <button className="plain" type="button" onClick={shut}>Close</button></div>
      </div>
    </dialog>
  );
}
