'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { gsap, useGSAP, travel, MOVE } from '../lib/motion';
import { DAYS, ENTRY, FIGHTERS, GAMES, PLACES, PRIZE, SCENE_OF, coins, dayIn } from '../lib/data';
import { EYES, fromCode, ownLook } from '../lib/look';
import { api, clock, cups, me, next, pick, said, useCups, type Me } from '../lib/me';
import type { InviteView, WaitingRow } from '../lib/views';
import Ghost from './Ghost';
import Portrait from './Portrait';
import Scene from './Scene';

type Open = { at: WaitingRow } | { invite: InviteView; code: string };

// How far away somebody stands: the fuller their cup, the closer they are. Each line of the crowd is cups with up to that many places taken.
const LINES = [6, 12, 16, PLACES];
const face = (code: string) => fromCode(code) ?? ownLook(0);

// People who already have a place in a cup, standing in the city at night. Pick one, look them in the eye, join their cup.
export default function Join() {
  const who = me.use(), router = useRouter(), { name, fx, alt } = SCENE_OF['/join'];
  useEffect(() => { if (who === null) { next.set(location.pathname + location.search); router.replace('/enter'); } }, [who, router]);
  return (
    <main className="app join night-ground">
      <div className="back"><Scene name={name} fx={fx} alt={alt} now words={<h1><span><i>Who is</i></span> <span><i>waiting</i></span></h1>} /></div>
      {who && <Room who={who} />}
    </main>
  );
}

function Room({ who }: { who: Me }) {
  const el = useRef<HTMLDivElement>(null), box = useRef<HTMLDialogElement>(null), now = useCups();
  const [game, setGame] = useState(-1), [near, setNear] = useState(''), [open, setOpen] = useState<Open | null>(null), [wrong, setWrong] = useState(''), [busy, setBusy] = useState(false), [gone, setGone] = useState('');
  const list = (now?.waiting ?? []).filter(w => game < 0 || w.game === game), lines = LINES.map((top, n) => list.filter(w => w.taken <= top && w.taken > (LINES[n - 1] ?? 0))), here = now !== undefined;

  // a friend's invite link opens straight on their challenge
  useEffect(() => {
    const code = new URLSearchParams(location.search).get('invite'); if (!code) return;
    history.replaceState(history.state, '', '/join');
    api<InviteView>(`friendlies/${encodeURIComponent(code)}`).then(invite => {
      if (invite.mine) setGone('That is your own invite. Send the link to a friend.');
      else if (!invite.open) setGone('That match already has two players.');
      else setOpen({ invite, code });
    }, e => setGone(said(e)));
  }, []);

  useGSAP(() => {
    if (!here || !matchMedia(MOVE).matches) return;
    gsap.from('.person', { yPercent: 45, autoAlpha: 0, duration: 0.8, stagger: 0.07, ease: 'back.out(1.3)', delay: 0.1 });
    // on a phone the crowd walks over the title, so it steps back
    if (innerWidth < 900) gsap.to(document.querySelector('.join h1'), { autoAlpha: 0, ease: 'none', scrollTrigger: { start: 20, end: 130, scrub: true } });
    // the closer a line stands, the more it moves
    gsap.utils.toArray<HTMLElement>('.line').forEach((l, i) => { if (i) gsap.from(l, { y: i * 70, ease: 'none', scrollTrigger: { trigger: l, start: 'top bottom', end: 'clamp(top 45%)', scrub: 0.4 } }); });
  }, { dependencies: [game, here], scope: el, revertOnUpdate: true });

  useGSAP(() => {
    if (!open) return;
    if (!box.current!.open) box.current!.showModal();
    if (!matchMedia(MOVE).matches) return;
    gsap.timeline().from('.duo .mine', { xPercent: -130, rotation: -14, duration: 0.6, ease: 'power4.out' }, 0.05).from('.duo .theirs', { xPercent: 130, rotation: 14, duration: 0.6, ease: 'power4.out' }, 0.05)
      .fromTo('.duo .versus', { scale: 3, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.35, ease: 'power4.in' }, 0.35).from('.deal > *', { y: 26, autoAlpha: 0, duration: 0.45, stagger: 0.06, ease: 'power3.out' }, 0.45);
  }, { dependencies: [open], scope: box });

  const shut = () => { box.current?.close(); setOpen(null); setWrong(''); };
  const take = async () => {
    if (!open || busy) return;
    setBusy(true); setWrong('');
    try {
      if ('invite' in open) await api(`friendlies/${open.code}`, {}); else await api(`cups/${open.at.cup}/enter`, {});
      pick.set(null); cups.refresh(); box.current?.close(); travel('/play');
    } catch (e) { setWrong(said(e)); cups.refresh(); } finally { setBusy(false); }
  };
  const them = open && ('invite' in open ? { ...open.invite.from, sub: 'Invited you' } : { ...open.at, sub: open.at.practice ? 'Practice ghost' : `${open.at.won} won, ${open.at.lost} lost` });

  return (
    <div ref={el} className="room">
      <div className="side">
        <div className="chips picks" role="group" aria-label="Show one game">
          {['All games', ...GAMES.map(g => g.name)].map((n, i) => <label key={n}><input type="radio" name="only" checked={game === i - 1} onChange={() => setGame(i - 1)} /><span>{n}</span></label>)}
        </div>
        {gone ? <p className="fine" role="status">{gone}</p> : <p className="fine">The closer they stand, the sooner their cup fills up. Practice ghosts wait here too, so a cup is never empty.</p>}
      </div>
      <div className="street" onPointerLeave={() => setNear('')}>
        {here && lines.map((l, n) => (l.length || n === 3) && <ul key={n} className={`line l${n}`}>
          {l.map(w => {
            const look = face(w.look), id = `${w.name} ${w.cup}`;
            return (
              <li key={id} className="person" style={{ ['--eye' as string]: EYES[look.eye].c ?? FIGHTERS[0].eye }}>
                <button type="button" onClick={() => setOpen({ at: w })} onPointerEnter={() => setNear(id)} onFocus={() => setNear(id)} onBlur={() => setNear('')}>
                  <Portrait look={look} mood={near === id ? 'angry' : 'calm'} />
                  <span className="bib"><b>{w.name}</b><span className={w.practice ? 'rec bot' : 'rec'}>{w.practice ? 'Practice ghost' : `${w.won} won, ${w.lost} lost`}</span><span className="want"><span>{GAMES[w.game].name}, {dayIn(w.day)}</span><strong>{w.taken} of {PLACES}</strong></span></span>
                </button>
              </li>
            );
          })}
          {n === 3 && <li className="person spot"><a href="/play" onClick={() => pick.set({ game: Math.max(0, game), day: 0 })}><Portrait look={who.look} mood="calm" /><span className="bib"><b>{list.length ? 'Take a place' : 'Nobody yet. Be first'}</b><span>This spot is yours. Enter a cup.</span></span></a></li>}
        </ul>)}
      </div>

      <dialog ref={box} className="facing" aria-label={open && 'invite' in open ? 'Join this match' : 'Join this cup'} onClose={() => { setOpen(null); setWrong(''); }} onClick={e => e.target === box.current && shut()}>
        {open && them && <div className="sheet">
          <div className="duo"><Ghost className="mine" look={who.look} name={who.name} sub="You" lit mood="angry" /><b className="versus" aria-hidden="true">VS</b><Ghost className="theirs" look={face(them.look)} name={them.name} sub={them.sub} lit mood="angry" /></div>
          <div className="deal">
            {'invite' in open ? <><h2>{them.name} wants {GAMES[open.invite.game].name}</h2><p>{open.invite.playAt ? `You would play ${clock(open.invite.playAt)}. ` : ''}{GAMES[open.invite.game].rule} This is a free match between the two of you, so it costs no coins.</p></>
              : <><h2>{them.name} is in the {GAMES[open.at.game].name} cup</h2><p>{DAYS[open.at.day]}, with {PLACES - open.at.taken} of {PLACES} places left. You drop {coins(ENTRY)} to enter, and the winner takes {coins(PRIZE)}.</p><p>The draw decides who you meet, so nobody can pick an easy match.</p></>}
            {wrong && <p className="wrong" role="alert">{wrong}</p>}
            <div className="acts"><button className="cut" type="button" disabled={busy} onClick={take}>{'invite' in open ? 'Play for free' : `Enter for ${coins(ENTRY)}`}</button><button className="plain" type="button" onClick={shut}>Not this one</button></div>
          </div>
        </div>}
      </dialog>
    </div>
  );
}
