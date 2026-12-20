'use client';
import { useRef, useState, type ReactNode } from 'react';
import { gsap, useGSAP, MOVE } from '../lib/motion';
import { GAMES, HOST_BUDGETS, HOST_SIZES, SCENE_OF } from '../lib/data';
import { api, said } from '../lib/me';
import Scene from './Scene';

// A school, company or game group asks GhostCup to run their cup. One question a screen, then it waits in the owner's room.
const LAST = 5;
const NO = ['Write the name of your school, company or group.', 'Pick a game, or write its name.', 'Pick how many players.', 'Pick a day, or tap Not sure yet.', 'Pick your budget.', ''];

function Chips({ name, of, at, onAt, wide }: { name: string; of: readonly string[]; at: number; onAt: (i: number) => void; wide?: boolean }) {
  return <div className={wide ? 'chips one' : 'chips'}>{of.map((o, i) => <label key={o}><input type="radio" name={name} checked={at === i} onChange={() => onAt(i)} /><span>{o}</span></label>)}</div>;
}

export default function Host() {
  const el = useRef<HTMLElement>(null), { name: scene, fx, alt } = SCENE_OF['/host'];
  const [step, setStep] = useState(0), [who, setWho] = useState(''), [game, setGame] = useState(''), [other, setOther] = useState(false), [size, setSize] = useState(-1);
  const [day, setDay] = useState(''), [unsure, setUnsure] = useState(false), [budget, setBudget] = useState(-1), [name, setName] = useState(''), [reach, setReach] = useState(''), [site, setSite] = useState('');
  const [wrong, setWrong] = useState(''), [busy, setBusy] = useState(false), [sent, setSent] = useState(false);
  useGSAP(() => { if (matchMedia(MOVE).matches) gsap.from('.gate h1 i', { yPercent: 120, duration: 0.9, stagger: 0.08, ease: 'expo.out', delay: 0.15 }); }, { scope: el });
  useGSAP(() => { if (matchMedia(MOVE).matches) gsap.from('.gate .sheet > *', { y: 26, autoAlpha: 0, duration: 0.5, stagger: 0.05, ease: 'power3.out', clearProps: 'transform,opacity,visibility' }); }, { dependencies: [step, sent], scope: el });

  const ok = [who.trim().length >= 2, game.trim().length >= 2, size >= 0, unsure || !!day, budget >= 0, true][step];
  const back = () => { setWrong(''); setStep(step - 1); };
  const next = async () => {
    if (!ok) return setWrong(NO[step]);
    setWrong('');
    if (step < LAST) return setStep(step + 1);
    setBusy(true);
    try { await api('hosts', { who, game, size, day: unsure ? '' : day, budget, name, reach, site }); setSent(true); } catch (e) { setWrong(said(e)); } finally { setBusy(false); }
  };
  const today = new Date().toISOString().slice(0, 10);
  const screens: ReactNode[] = [
    <><h2>Who is the cup for?</h2><label className="field text"><span>Name of your school, company or group</span><input value={who} onChange={e => setWho(e.target.value)} maxLength={80} placeholder="Like: Unilag Gaming Club" autoComplete="organization" autoFocus /></label></>,
    <><h2>Which game?</h2><div className="chips which">{GAMES.map(g => <label key={g.name}><input type="radio" name="game" checked={!other && game === g.name} onChange={() => { setOther(false); setGame(g.name); }} /><span>{g.name}</span></label>)}
      <label><input type="radio" name="game" checked={other} onChange={() => { setOther(true); setGame(''); }} /><span>Another game</span></label></div>
      {other && <label className="field text"><span>Name of the game</span><input value={game} onChange={e => setGame(e.target.value)} maxLength={40} placeholder="Like: Blood Strike" autoFocus /></label>}</>,
    <><h2>How many players?</h2><Chips name="size" of={HOST_SIZES} at={size} onAt={setSize} /></>,
    <><h2>When?</h2><label className="field text"><span>Day of the cup</span><input type="date" value={day} min={today} onChange={e => { setDay(e.target.value); setUnsure(false); }} /></label>
      <div className="chips"><label><input type="checkbox" checked={unsure} onChange={e => { setUnsure(e.target.checked); if (e.target.checked) setDay(''); }} /><span>Not sure yet</span></label></div></>,
    <><h2>Your budget</h2><p>What GhostCup charges to run your cup. The prize is yours to choose, on top.</p><Chips name="budget" of={HOST_BUDGETS} at={budget} onAt={setBudget} wide /></>,
    <><h2>How do we reach you?</h2><label className="field text"><span>Your name</span><input value={name} onChange={e => setName(e.target.value)} maxLength={60} autoComplete="name" autoFocus /></label>
      <label className="field text"><span>Phone or email</span><input value={reach} onChange={e => setReach(e.target.value)} maxLength={80} autoComplete="email" inputMode="email" /></label>
      <label className="trap" aria-hidden="true"><span>Leave this empty</span><input value={site} onChange={e => setSite(e.target.value)} tabIndex={-1} autoComplete="off" /></label></>
  ];

  return (
    <main ref={el} className="app host">
      <div className="back"><Scene name={scene} fx={fx} alt={alt} now /></div>
      <div className="gate">
        <h1><span><i>Run</i></span> <span><i>your cup</i></span></h1>
        <p className="pitch">GhostCup runs esports cups for schools, companies and game groups: sign-ups, the draw, checked results and live streams. From ₦100,000.</p>
        {sent ? <div className="sheet" role="status">
          <h2>Sent</h2><p>Thank you, {name.trim()}. We will reach you on <b>{reach.trim()}</b> to plan your cup.</p>
          <div className="acts"><a className="cut" href="/">Back home</a></div>
        </div> : <form className="sheet" noValidate onSubmit={e => { e.preventDefault(); next(); }}>
          {screens[step]}
          {wrong && <p className="wrong" role="alert">{wrong}</p>}
          <div className="acts"><button className="cut" type="submit" disabled={busy}>{step < LAST ? 'Next' : busy ? 'Sending' : 'Send'}</button>{step > 0 && <button className="plain" type="button" onClick={back}>Back</button>}<span className="tip">{step + 1} of {LAST + 1}</span></div>
        </form>}
      </div>
    </main>
  );
}
