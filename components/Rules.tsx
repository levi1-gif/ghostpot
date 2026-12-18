'use client';
import { useEffect, useRef } from 'react';
import { gsap, useGSAP, MOVE } from '../lib/motion';
import { ENTRY, FEE, GAMES, PLACES, POT, PRIZE, PROOF_FROM, ROUNDS, SCENE_OF, START, coins, amount } from '../lib/data';
import { Mask } from './Eyes';
import Jar from './Jar';
import Scene from './Scene';

// The rules as a drawer of folders. Each one slides up and stops on top of the last, and every tab stays in view.
export default function Rules() {
  const el = useRef<HTMLElement>(null), { name, fx, alt } = SCENE_OF['/rules'];
  // a folder taller than the screen waits until its end has been read before the next one covers it
  useEffect(() => {
    const o = new ResizeObserver(all => all.forEach(x => { const f = x.target as HTMLElement; f.style.setProperty('--h', `${f.offsetHeight}px`); }));
    el.current!.querySelectorAll('.folder').forEach(f => o.observe(f));
    return () => o.disconnect();
  }, []);
  useGSAP(() => {
    if (!matchMedia(MOVE).matches) return;
    gsap.from('.back .words i', { yPercent: 120, duration: 0.9, stagger: 0.08, ease: 'expo.out', delay: 0.15 });
    // the folder going under fades as the next one slides over it, so a tab never lands in the middle of a sentence
    const all = gsap.utils.toArray<HTMLElement>('.folder');
    all.slice(1).forEach((f, i) => gsap.to(all[i].querySelectorAll('.inside > *'), { autoAlpha: 0, ease: 'power1.in', scrollTrigger: { trigger: f, start: 'top 92%', end: 'top 40%', scrub: true } }));
    gsap.utils.toArray<HTMLElement>('.folder').forEach(f => { gsap.from(f.querySelectorAll('.shows > *'), { y: 70, autoAlpha: 0, duration: 0.7, stagger: 0.08, ease: 'back.out(1.5)', scrollTrigger: { trigger: f, start: 'top 60%' } }); });
  }, { scope: el });
  const open = (n: number) => {
    const all = [...el.current!.querySelectorAll<HTMLElement>('.folder')], first = all[0].parentElement!.getBoundingClientRect().top + scrollY;
    scrollTo({ top: first + all.slice(0, n).reduce((sum, f) => sum + f.offsetHeight, 0) - 58, behavior: matchMedia(MOVE).matches ? 'smooth' : 'instant' });
  };
  const folders: { tab: string; title: string; body: React.ReactNode; shows: React.ReactNode }[] = [
    { tab: 'Enter', title: 'Everybody puts in the same', body: <><p>Pick a game and a cup, then drop {coins(ENTRY)} in the pot to take one of the {PLACES} places. The draw is random, so nobody can choose an easy match.</p><p>You can leave and get your coins back until the cup is full. When the cup starts, or whenever you ask, practice ghosts take the empty places so nobody waits for ever.</p></>, shows: <><Mask finish="king" eye="#ffb02e" mood="angry" className="flip" /><b className="giant">{PLACES}<small>players, {coins(ENTRY)} each</small></b><Mask finish="brawler" eye="#4de8f4" mood="angry" /></> },
    { tab: 'Pot', title: 'The pot locks', body: <><p>The pot is held until the cup has a winner, and no player can touch it.</p><p>Coins are free. You start with {amount(START)}, and you get more for free when you run out. Nobody can buy them or turn them into money.</p></>, shows: <><Jar level={100} /><dl><dt>In the pot</dt><dd>{amount(POT)}</dd><dt>GhostPot keeps {FEE * 100}%</dt><dd>{amount(POT - PRIZE)}</dd><dt>Winner gets</dt><dd className="most">{amount(PRIZE)}</dd></dl></> },
    { tab: 'Play', title: 'Play the way you always do', body: <><p>Use your own phone or console. Record your screen and show your match code first, so nobody can send an old video.</p><p>Play within 20 minutes, or set a time in the next 24 hours that you both agree to. Win and you go through. Five wins at most and the pot is yours.</p></>, shows: <ul className="wins">{GAMES.map(g => <li key={g.name}><b>{g.name}</b><span>{g.rule}</span></li>)}</ul> },
    { tab: 'Result', title: 'You both say who won', body: <><p>Neither of you sees the other answer. If they match, the winner goes through straight away.</p><p>From the {ROUNDS[PROOF_FROM].toLowerCase()}s on, you both send the final score screen too. Whoever never answers is out.</p></>, shows: <><figure><Mask finish="bone" eye="#ff3048" mood="happy" /><figcaption>I won</figcaption></figure><figure><Mask finish="hacker" eye="#b45cff" mood="lost" /><figcaption>I lost</figcaption></figure></> },
    { tab: 'Dispute', title: 'Nobody can gang up on you', body: <><p>If your answers are different, the cup waits while a referee watches both recordings. After 30 minutes without one, whoever sent a recording goes through. If you both did, you play again.</p><p>Friends and fans have no vote. A hundred reports without proof change nothing. Whoever lied is out of the cup.</p></>, shows: <><Mask finish="striker" eye="#ff3a2e" mood="angry" /><b className="giant ref">Player 1<small>That is all the referee sees of you</small></b></> },
    { tab: 'Fans', title: 'Anyone can watch', body: <><p>Players can stream their match from YouTube or Twitch, and it shows on the <a href="/watch">Watch page</a> for everybody. You don&rsquo;t need to sign in to watch.</p><p>Backing a side with free coins is on the way. <a href="/terms">Read the full terms</a></p></>, shows: <>{(['wanderer', 'boss', 'king'] as const).map((m, i) => <Mask key={m} finish={m} eye={['#7dff5a', '#ff5fa8', '#ffb02e'][i]} mood={i === 1 ? 'angry' : 'happy'} />)}</> }
  ];
  return (
    <main ref={el} className="app rules">
      <div className="back"><Scene name={name} fx={fx} alt={alt} now words={<h1><span><i>Fair play</i></span> <span><i>only</i></span></h1>} /></div>
      <div className="drawer">{folders.map((f, i) => <section key={f.tab} className={`folder f${i}`} style={{ ['--n' as string]: i }}><button className="lip" type="button" aria-label={`Open ${f.tab}`} onClick={() => open(i)}>{f.tab}</button><div className="inside"><div className="says"><h2>{f.title}</h2>{f.body}</div><div className="shows">{f.shows}</div></div></section>)}</div>
    </main>
  );
}
