'use client';
import { useEffect, useRef, useState } from 'react';
import { gsap, useGSAP, card, hold, lag, unfold, MOVE, TURNED, follow, own, ride } from '../lib/motion';
import { wide } from '../lib/art';
import { ARENAS, GAMES, OTHER } from '../lib/data';
import { ownLook } from '../lib/look';
import { pick, useShelf } from '../lib/me';
import Portrait from './Portrait';
import { Cuts, Lines, Upright } from './Scene';

// Plain colour and a few words first. As you scroll, a painting rises as a tilted folder and grows until it fills the screen.
// Then one list of names: choose another, and its world takes the place of this one.
export default function Games() {
  const el = useRef<HTMLElement>(null), last = useRef(0), [on, setOn] = useState(0), [here, setHere] = useState(true), { hidden, added } = useShelf();
  // a game the owner took off the site is not on the list
  useEffect(() => { if (hidden.includes(on)) setOn(Math.max(0, GAMES.findIndex((_, i) => !hidden.includes(i)))); }, [hidden, on]);
  useGSAP(() => {
    gsap.matchMedia().add({ move: MOVE, turned: TURNED }, c => {
      if (!c.conditions!.move) return;
      const { small, lean } = card(), all = el.current!.querySelector<HTMLElement>('.worlds')!, mine = own(), held = hold(el.current!.querySelector<HTMLElement>('.yard')!, 1.3, 1), t = gsap.timeline({
        defaults: { ease: 'none' }, ...(mine ? { paused: true } : { onUpdate: () => setHere(t.progress() > 0.6), scrollTrigger: { ...held, scrub: lag() } })
      });
      el.current!.classList.add('pinned'); setHere(false);
      gsap.from('.intro h2 i', { yPercent: 115, duration: 0.9, stagger: 0.09, ease: 'expo.out', scrollTrigger: { trigger: el.current, start: 'top 45%' } });
      gsap.from('.intro p', { y: 30, autoAlpha: 0, duration: 0.8, delay: 0.3, ease: 'power3.out', scrollTrigger: { trigger: el.current, start: 'top 45%' } });
      t.fromTo(all, { y: () => innerHeight * 0.95 }, { y: 0, duration: 0.62 }, 0.05).to('.intro', { y: () => -innerHeight * 0.5, autoAlpha: 0, duration: 0.42 }, 0.08)
        .add(unfold(all, { small, lean: -lean }).duration(0.62), 0.05).to({}, { duration: 0.33 });
      const off = mine ? ride(t, held.trigger) : () => {}; if (mine) follow(held.trigger, p => setHere(p > 0.6));
      return () => { off(); el.current?.classList.remove('pinned'); setHere(true); };
    });
  }, { scope: el });
  // the section before this one stands on this colour as it leaves
  useEffect(() => { document.documentElement.style.setProperty('--pick', ARENAS[on].ground); }, [on]);
  // choosing a world: this one folds up and flies off, the next one comes up behind it and opens
  useGSAP(() => {
    const from = last.current; last.current = on;
    if (from === on || !matchMedia(MOVE).matches) return;
    const [a, b] = [from, on].map(i => el.current!.querySelectorAll<HTMLElement>('.world')[i]), h = innerHeight, { small, lean } = card();
    b.querySelectorAll('img').forEach(i => i.decode().catch(() => {}));   // ready before it comes into sight
    gsap.set([a, b], { visibility: 'visible' }); gsap.set(b, { y: h * 1.1 });
    const t = gsap.timeline({ onInterrupt: end, onComplete: end });
    t.add(unfold(a, { small, lean, shut: true }).duration(0.5), 0).to(a, { y: -h * 1.1, duration: 0.6, ease: 'power2.in' }, 0.16)
      .to(b, { y: 0, duration: 0.75, ease: 'power3.out' }, 0.42).add(unfold(b, { small, lean: -lean, ease: 'power2.inOut' }).duration(0.6), 0.74)
      .from(b.querySelector('.champ'), { xPercent: 26, duration: 1, ease: 'power3.out' }, 0.62);
    function end() { gsap.set([a, b, ...el.current!.querySelectorAll('.world > .cuts, .world > .cuts > *')], { clearProps: 'all' }); }
    return end;
  }, { dependencies: [on], scope: el, revertOnUpdate: true });

  const game = GAMES[on];
  return (
    <section ref={el} id="games" className="games" style={{ ['--now' as string]: ARENAS[on].ground }}>
      <div className="yard"><div data-deep>
        <Lines v={[31, 78]} h={[32, 68]} />
        <header className="intro"><h2><span><i>Pick</i></span> <span><i>your</i></span> <span><i>game</i></span></h2><p>You play inside the game itself, on your own phone or console. Go alone in a cup, or bring a team for a 2v2, 4v4 or even 1v2. GhostCup finds who you play and checks who won.</p></header>
        <div className="worlds">
          {ARENAS.map((a, i) => (
            <div key={i} className={i === on ? 'world on' : 'world'} aria-hidden="true" style={{ ['--at' as string]: a.at }}>
              <div className={a.flip ? 'scape flip' : 'scape'}>{a.layers.map((l, n) => <Upright key={l} name={n ? undefined : a.art}><img className={l || 'bg'} {...wide(a.art + (l && '-' + l))} width={1344} height={756} alt="" loading="lazy" decoding="async" /></Upright>)}</div>
              <div className="champ"><Portrait look={ownLook(a.who)} mood="angry" big /></div><Cuts />
            </div>
          ))}
          <Cuts />
        </div>
        <div className={here ? 'choose here' : 'choose'} data-fade>
          <p className="ask">Pick your game</p>
          <ul>{GAMES.map((g, i) => !hidden.includes(i) && <li key={g.name}><button type="button" aria-pressed={i === on} onClick={() => setOn(i)}>{g.name}</button></li>)}{added.slice(0, hidden.length + 1).map(a => <li key={a.name} className="any"><a href="/play" onClick={() => pick.set({ game: OTHER, title: a.name, day: 0, how: 'friend' })}>{a.name}</a></li>)}<li className="any"><a href="/play" onClick={() => pick.set({ game: OTHER, day: 0, how: 'friend' })}>Other game</a></li></ul>
          <a className="cut big" href="/play" onClick={() => pick.set({ game: on, day: 0 })}>Play {game.name}</a>
          <p className="rule" aria-live="polite">{game.rule}</p>
        </div>
        <Cuts />
      </div></div>
    </section>
  );
}
