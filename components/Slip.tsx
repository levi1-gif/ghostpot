'use client';
import { useRef, useState } from 'react';
import { gsap, useGSAP, travel, MOVE } from '../lib/motion';
import { pick, placesIn, useCups } from '../lib/me';
import { DAYS, GAMES, PLACES, PRIZE, naira } from '../lib/data';
import { Mask, type Mood } from './Eyes';

// The cup slip: pick a game and a day, and see what the winner takes home and how many places are left.
export default function Slip({ onMood }: { onMood: (m: Mood) => void }) {
  const el = useRef<HTMLFormElement>(null), [game, setGame] = useState(0), [day, setDay] = useState(0), cup = game * 10 + day, last = useRef(cup), left = PLACES - placesIn(useCups(), game, day);
  useGSAP(() => {
    if (last.current === cup || !matchMedia(MOVE).matches) return;
    last.current = cup;
    const q = gsap.utils.selector(el), dx = q('.win')[0].offsetWidth * 0.5;
    gsap.timeline().fromTo(q('.toss'), { x: i => (i ? dx : -dx), y: 0, autoAlpha: 1 }, { keyframes: { y: [0, -34, 0] }, x: 0, duration: 0.42, ease: 'none' }).set(q('.toss'), { autoAlpha: 0 })
      .fromTo(q('.win b'), { scale: 1.35 }, { scale: 1, duration: 0.6, ease: 'elastic.out(1,.45)' }, 0.36);
  }, { dependencies: [cup], scope: el });
  return (
    <form ref={el} className="slip" action="/play" onSubmit={e => { e.preventDefault(); pick.set({ game, day }); travel('/play'); }} onPointerEnter={() => onMood('angry')} onPointerLeave={() => onMood('calm')}>
      <fieldset><legend>Pick a game</legend><div className="chips">{GAMES.map((g, i) => <label key={g.name}><input type="radio" name="game" value={g.name} checked={game === i} onChange={() => setGame(i)} /><span>{g.name}</span></label>)}</div></fieldset>
      <fieldset><legend>Pick a cup</legend><div className="chips nums">{DAYS.map((d, i) => <label key={d}><input type="radio" name="day" value={d} checked={day === i} onChange={() => setDay(i)} /><span>{d}</span></label>)}</div></fieldset>
      <div className="win">
        <div className="side"><Mask className="flip" finish="king" eye="#ffb02e" mood="angry" /><span>You</span></div>
        <p aria-live="polite">Winner gets<b>{naira(PRIZE)}</b>{left} of {PLACES} places left</p>
        <div className="side"><Mask finish="bone" eye="#ff3048" mood="angry" /><span>{PLACES - 1} others</span></div>
        <i className="coin toss" /><i className="coin toss" />
      </div>
      <button className="cut" type="submit">Enter a cup</button>
    </form>
  );
}
