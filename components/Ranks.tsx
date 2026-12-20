'use client';
import { useRef, useState } from 'react';
import { gsap, useGSAP, MOVE } from '../lib/motion';
import { FIGHTERS, GAMES, SCENE_OF } from '../lib/data';
import { EYES, fromCode } from '../lib/look';
import { me, useRanks, useShelf } from '../lib/me';
import { pageFor } from '../lib/names';
import { Mask } from './Eyes';
import Ghost from './Ghost';
import Scene from './Scene';

// The leaderboard: the top three stand on their steps in front of the great burning cup, everybody else climbs below them.
export default function Ranks() {
  const el = useRef<HTMLElement>(null), who = me.use(), [game, setGame] = useState(-1), { hidden } = useShelf(), [near, setNear] = useState(-1), { name, fx, alt } = SCENE_OF['/leaderboard'];
  // places nobody has earned yet are shown as open
  const live = useRanks(game), known = live !== undefined, list = live?.top ?? [], first = (known ? [0, 1, 2] : []).map(p => list[p] ?? null), rest = list.slice(3), open = known ? Math.max(0, 7 - Math.max(3, list.length)) : 0;
  const most = list[0]?.won || 1, mine = live?.me, record = (r: { won: number; lost: number }) => `${r.won} won, ${r.lost} lost`;

  useGSAP(() => { if (matchMedia(MOVE).matches) gsap.from('.back .words i', { yPercent: 120, duration: 0.9, stagger: 0.08, ease: 'expo.out', delay: 0.15 }); }, { scope: el });
  useGSAP(() => {
    if (!known || !matchMedia(MOVE).matches) return;
    const t = gsap.timeline({ delay: 0.2 });
    [2, 1, 0].forEach((p, i) => t.from(`.p${p} .step`, { yPercent: 100, duration: 0.5, ease: 'power3.out' }, i * 0.22).from(`.p${p} .ghost`, { y: -260, rotation: p === 1 ? -9 : 9, autoAlpha: 0, duration: 0.45, ease: 'power3.in' }, i * 0.22 + 0.2));
    t.fromTo('.podium', { y: 0 }, { keyframes: { y: [0, 10, -4, 0] }, duration: 0.35, ease: 'none' }, 1.08);
    gsap.from('.ladder li', { xPercent: -8, autoAlpha: 0, duration: 0.6, stagger: 0.05, ease: 'power3.out', scrollTrigger: { trigger: '.ladder', start: 'top 88%' } });
    gsap.from('.ladder i.bar', { scaleX: 0, duration: 1, stagger: 0.05, ease: 'expo.out', scrollTrigger: { trigger: '.ladder', start: 'top 88%' } });
  }, { dependencies: [game, known], scope: el, revertOnUpdate: true });

  return (
    <main ref={el} className="app ranks">
      <div className="back"><Scene name={name} fx={fx} alt={alt} now words={<h1 aria-label="Leaderboard"><span><i>Leader</i></span><span><i>board</i></span></h1>} /></div>
      <div className="summit">
        <div className="chips picks" role="group" aria-label="Show one game">{['All games', ...GAMES.map(g => g.name)].map((n, i) => !hidden.includes(i - 1) && <label key={n}><input type="radio" name="only" checked={game === i - 1} onChange={() => setGame(i - 1)} /><span>{n}</span></label>)}</div>
        <ol className="podium" key={game}>
          {first.map((r, p) => <li key={p} className={`p${p}`}>{r ? <a href={pageFor(r.name)}><Ghost look={fromCode(r.look)} name={r.name} sub={record(r)} lit={p === 0} mood={p === 0 ? 'happy' : 'angry'} /></a> : <Ghost name="Open" sub="Nobody stands here yet" />}<div className="step"><b>{r?.place ?? p + 1}</b></div></li>)}
        </ol>
      </div>
      <div className="climbers">
        <ol className="ladder" start={4} key={game} onPointerLeave={() => setNear(-1)}>
          {rest.map((r, i) => {
            const l = fromCode(r.look)!, c = EYES[l.eye].c;
            return <li key={r.name} style={{ ['--eye' as string]: c, ['--in' as string]: Math.min(i, 6) }} onPointerEnter={() => setNear(i)}>
              <span className="no">{r.place}</span><Mask finish={FIGHTERS[l.mask].mask} eye={c} mood={near === i ? 'angry' : 'calm'} /><b><a href={pageFor(r.name)}>{r.name}</a></b>
              <span className="rec">{record(r)}</span>{r.waiting && <a className="cut" href="/join">Waiting<span>&nbsp;now</span></a>}
              <i className="bar" style={{ width: `${Math.max(4, (r.won / most) * 100)}%` }} />
            </li>;
          })}
          {Array.from({ length: open }, (_, i) => <li key={`open ${i}`} className="free" style={{ ['--eye' as string]: '#fff', ['--in' as string]: rest.length + i }}><span className="no">{Math.max(3, list.length) + i + 1}</span><Mask finish={FIGHTERS[(i + 3) % FIGHTERS.length].mask} eye="#fff" /><b>Open</b><span className="rec">Nobody yet</span></li>)}
        </ol>
        {who !== undefined && <div className="yours">{who ? <><Mask finish={FIGHTERS[who.look.mask].mask} eye={EYES[who.look.eye].c} /><p><b>{mine ? `You are number ${mine.place}` : who.name}</b>{mine ? `${who.name}, with ${mine.won} won and ${mine.lost} lost.` : 'You have not played a cup match yet. Your place shows here after the first one.'}</p><a className="plain" href={pageFor(who.name)}>Your page</a><a className="cut" href="/play">Play a match</a></> : <><p><b>Where would you be?</b>Put on a mask and find out.</p><a className="cut" href="/enter">Create account</a></>}</div>}
        <p className="fine">Most wins first. Only cup matches between two people count. Practice cups, friend matches and empty places do not.</p>
      </div>
    </main>
  );
}
