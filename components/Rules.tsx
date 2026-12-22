'use client';
import { useEffect, useRef } from 'react';
import { gsap, useGSAP, MOVE } from '../lib/motion';
import { GAMES, HERE_MINUTES, PLACES, PROOF_FROM, ROUNDS, SCENE_OF, TEAM, amount } from '../lib/data';
import { useShelf } from '../lib/me';
import { Mask } from './Eyes';
import Jar from './Jar';
import Scene from './Scene';

// The rules as a drawer of folders. Each one slides up and stops on top of the last, and every tab stays in view.
export default function Rules() {
  const el = useRef<HTMLElement>(null), shelf = useShelf(), { name, fx, alt } = SCENE_OF['/rules'];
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
    all.slice(1).forEach((f, i) => gsap.to(all[i].querySelectorAll('.inside > *'), { autoAlpha: 0, ease: 'power1.in', scrollTrigger: { trigger: f, start: 'top 92%', end: () => innerWidth < 600 ? 'top 12%' : 'top 40%', scrub: true } }));
    gsap.utils.toArray<HTMLElement>('.folder').forEach(f => { gsap.from(f.querySelectorAll('.shows > *'), { y: 70, autoAlpha: 0, duration: 0.7, stagger: 0.08, ease: 'back.out(1.5)', scrollTrigger: { trigger: f, start: 'top 60%' } }); });
  }, { scope: el });
  const open = (n: number) => {
    const all = [...el.current!.querySelectorAll<HTMLElement>('.folder')], first = all[0].parentElement!.getBoundingClientRect().top + scrollY;
    scrollTo({ top: first + all.slice(0, n).reduce((sum, f) => sum + f.offsetHeight, 0) - 58, behavior: matchMedia(MOVE).matches ? 'smooth' : 'instant' });
  };
  const folders: { tab: string; title: string; body: React.ReactNode; shows: React.ReactNode }[] = [
    { tab: 'Enter', title: 'Free for everybody', body: <><p>Pick a game and an evening cup, and take one of the {PLACES} places. Nobody pays to get in. The draw is random, so nobody can choose an easy match. You get a ticket with a code of your own, and once the cup starts everybody can see who plays who.</p><p>A cup starts at the time it shows, full or not. In the {HERE_MINUTES} minutes before that, press I&rsquo;m here on the Play screen. Whoever does not is left out of the draw. Until it starts you can leave. If fewer than two people are there, the cup moves to its next evening.</p><p>Every cup is for phones, or for console and PC, so you only meet people who play on the same kind. If a cup is not full, some people go straight through the first round. Nobody ever gets that twice in the draw.</p><p>An event is a cup with its own name, time and prize, on the <a href="/events">Events page</a>. Some are free, and some cost coins you have won. You see the price before you enter. It starts at its time, and it is called off if too few come. Then your coins come back.</p></>, shows: <><Mask finish="king" eye="#ffb02e" mood="angry" className="flip" /><b className="giant">{PLACES}<small>players at most in an evening cup</small></b><Mask finish="brawler" eye="#4de8f4" mood="angry" /></> },
    { tab: 'Prize', title: 'One prize, known before you enter', body: <><p>Every cup shows its prize from the start. The evening cups pay {amount(shelf.prize)} coins. It is the same with two players or twenty. GhostCup puts it up, so no player pays for it, and the winner gets all of it.</p><p>Use the coins you win to enter events that have a price. Nobody can buy coins, and nobody can withdraw them or turn them into money.</p></>, shows: <><Jar level={100} /><dl><dt>To enter</dt><dd>Free</dd><dt>GhostCup keeps</dt><dd>0</dd><dt>Winner gets</dt><dd className="most">{amount(shelf.prize)}</dd></dl></> },
    { tab: 'Play', title: 'Play the way you always do', body: <><p>When you are drawn, you get the other player&rsquo;s in-game name, and they get yours. Use your own phone or console. Record your screen and show your match code first, so nobody can send an old video.</p><p>The match starts three minutes after the draw. From then you have 20 minutes to play and answer, or you both agree on a time in the next 24 hours.</p></>, shows: <ul className="wins">{[...GAMES.filter((_, i) => !shelf.hidden.includes(i)), ...shelf.added].map(g => <li key={g.name}><b>{g.name}</b><span>{g.rule}</span></li>)}</ul> },
    { tab: 'Result', title: 'You both say who won', body: <><p>Neither of you sees the other answer. If they match, the winner goes through straight away.</p><p>From the {ROUNDS[PROOF_FROM].toLowerCase()}s on, you both send the final score screen too. If only one of you answers, that answer counts. If neither of you does, you are both out.</p><p>In football games, turn penalties on. If you still end level you play again, two times at most. If you are level every time, you are both out.</p></>, shows: <><figure><Mask finish="bone" eye="#ff3048" mood="happy" /><figcaption>I won</figcaption></figure><figure><Mask finish="hacker" eye="#b45cff" mood="lost" /><figcaption>I lost</figcaption></figure></> },
    { tab: 'Check', title: 'Nobody can gang up on you', body: <><p>If your answers are different, your match waits while a referee checks both recordings. After 30 minutes without a decision, whoever sent a recording goes through. If you both did, you play again.</p><p>Friends and fans have no vote. Whoever lied is out of the cup, and their account can be suspended.</p></>, shows: <><Mask finish="striker" eye="#ff3a2e" mood="angry" /><b className="giant ref">Player 1<small>That is all the referee sees of you</small></b></> },
    { tab: 'Teams', title: 'Bring your people', body: <><p>Make a team on the <a href="/play">Play screen</a> and send your link. Everybody who opens it is in, up to {TEAM} players. Then find a team that is looking, or send your match link to a captain you know.</p><p>The two teams do not have to be the same size. Both captains say who won, and if their answers are different, the match does not count. Team matches are free, with no entry and no prize.</p><p>Some events are for teams. The captain enters everybody at once, and each player in the winning team gets the prize. The evening cups are one against one.</p></>, shows: <ul className="wins">{['1v1', '2v2', '1v2', '4v4'].map(n => <li key={n}><b>{n}</b><span>{{ '1v1': 'You against one player.', '2v2': 'Two friends on each side.', '1v2': 'One of you takes on two.', '4v4': 'A full squad against another.' }[n]}</span></li>)}</ul> },
    { tab: 'Fans', title: 'Anyone can watch', body: <><p>Players can stream their match, and it shows on the <a href="/watch">Watch page</a> for everybody. You don&rsquo;t need to sign in to watch.</p><p>With an account you can talk next to the match. Fans have no say in who wins. Sending gifts to players is coming soon. <a href="/terms">Read the full terms</a></p></>, shows: <>{(['wanderer', 'boss', 'king'] as const).map((m, i) => <Mask key={m} finish={m} eye={['#7dff5a', '#ff5fa8', '#ffb02e'][i]} mood={i === 1 ? 'angry' : 'happy'} />)}</> }
  ];
  return (
    <main ref={el} className="app rules">
      <div className="back"><Scene name={name} fx={fx} alt={alt} now words={<h1><span><i>Fair play</i></span> <span><i>only</i></span></h1>} /></div>
      <div className="drawer">{folders.map((f, i) => <section key={f.tab} className={`folder f${i}`} style={{ ['--n' as string]: i }}><button className="lip" type="button" aria-label={`Open ${f.tab}`} onClick={() => open(i)}>{f.tab}</button><div className="inside"><div className="says"><h2>{f.title}</h2>{f.body}</div><div className="shows">{f.shows}</div></div></section>)}</div>
    </main>
  );
}
