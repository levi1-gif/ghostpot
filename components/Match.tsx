'use client';
import { useRef, useState } from 'react';
import { gsap, useGSAP, follow, lag, arrive, hold, own, ride, PIN, TURNED } from '../lib/motion';
import { tall, wide } from '../lib/art';
import { PLACES, amount, coins } from '../lib/data';
import { useShelf } from '../lib/me';
import { Mask } from './Eyes';
import Scene, { Cuts, Lines, Upright } from './Scene';

const GOLD = '#ffb02e', CYAN = '#4de8f4', COINS = [0, 1, 2, 3, 4];
const Note = ({ children }: { children: React.ReactNode }) => <p className="note">{children}</p>;

// One cup told as a trip through the world: the King and the Brawler enter, the prize falls into the great cup, they play, the last one standing takes it.
// Every step is a painted scene, and the camera only ever moves forward through them.
export default function Match() {
  const el = useRef<HTMLElement>(null), [fight, setFight] = useState(false), { prize } = useShelf(), pays = useRef(prize); pays.current = prize;   // the prize the owner has set

  useGSAP(() => {
    const mm = gsap.matchMedia(), q = gsap.utils.selector(el);
    mm.add({ move: PIN, turned: TURNED }, c => {
      if (!c.conditions!.move) return;
      el.current!.classList.add('pinned');
      const stage = q('.trip')[0], [face, bowl, arena, win] = q('.shot') as HTMLElement[];
      arrive(q('[data-deep]')[0] as HTMLElement, stage, q('.s-face h3'));
      const W = () => stage.clientWidth, H = () => stage.clientHeight;
      // the numbers follow the story's own clock, so they are right whichever way and however fast you scroll
      const ramp = (t: number, at: number, by: number) => by * gsap.utils.clamp(0, 1, (t - at) / 0.2);
      const show = (node: HTMLElement, v: number) => { const text = amount(Math.round(v / 100) * 100); if (node.textContent !== text) node.textContent = text; };
      const mine = own(), held = hold(stage as HTMLElement, 4.7, 3.3), tl = gsap.timeline({ defaults: { ease: 'power2.inOut' }, ...(mine ? { paused: true } : { scrollTrigger: { ...held, scrub: lag() } }) });
      // a scene that is not on yet. On a phone it waits beside the screen, because a hidden one on top of the others still costs the phone as much as one you can see
      const aside = { x: () => W() * 3 }, on = (shot: HTMLElement, at: number) => { tl.set(shot, mine ? { x: 0 } : { autoAlpha: 1 }, at); }, off = (shot: HTMLElement, at: number) => { tl.set(shot, mine ? aside : { autoAlpha: 0 }, at); };
      const words = (shot: string, at: number) => { tl.fromTo(q(`${shot} h3 i`), { yPercent: 130 }, { yPercent: 0, duration: 0.4, stagger: 0.08, ease: 'power3.out' }, at); };
      const note = (shot: string, at: number) => { tl.fromTo(q(`${shot} .note`), { y: 60, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.2, ease: 'power3.out' }, at); };
      const bye = (shot: string, at: number) => { tl.to(q(`${shot} .note`), { y: 60, autoAlpha: 0, duration: 0.12, immediateRender: false }, at); };
      gsap.set([bowl, arena, win], mine ? aside : { autoAlpha: 0 });
      if (!mine) q('.sum')[0].textContent = '0'; q('.won b')[0].textContent = '0';

      // 1. face to face, each on their own side of the same city. Then the two sides open like doors, onto the great cup
      if (!mine) tl.fromTo(q('.half img'), { scale: 1 }, { scale: 1.25, duration: 1.1, ease: 'none' }, 0);
      tl.to(q('.s-face h3 i'), { yPercent: -130, duration: 0.25, ease: 'power2.in' }, 0.42)
        .to(q('.half.l'), { x: () => -W() * 0.6, duration: 0.62, ease: 'power3.in' }, 0.5).to(q('.half.r'), { x: () => W() * 0.6, duration: 0.62, ease: 'power3.in' }, 0.5)
        .to(q('.foe.l'), { x: () => -W() * 0.66, scale: 1.35, duration: 0.6, ease: 'power2.in' }, 0.46)
        .to(q('.s-face .foe.r'), { x: () => W() * 0.66, scale: 1.35, duration: 0.6, ease: 'power2.in' }, 0.46);
      bye('.s-face', 0.5);
      // 2. the great cup was waiting behind them: the camera flies through the doorway and it settles into view
      if (mine) tl.fromTo(q('.fog'), { opacity: 1 }, { opacity: 0, duration: 0.12, ease: 'none' }, 0.44); else tl.set(face, { zIndex: 2, backgroundColor: 'transparent' }, 0.44).fromTo(face, { '--hide': 1 }, { '--hide': 0, duration: 0.12, ease: 'none' }, 0.44);
      on(bowl, 0.44);
      tl.fromTo(q('.bowl .cam'), { scale: mine ? 1.4 : 1.6 }, { scale: 1, duration: 1.1, ease: 'power2.out' }, 0.5)
        .fromTo(q('.bowl .fg'), { scale: 2.2, yPercent: 18 }, { scale: 1, yPercent: 0, duration: 1.1, ease: 'power2.out' }, 0.5)
        .fromTo(q('.s-bowl .veil'), { opacity: 0.7 }, { opacity: 0, duration: 0.6, ease: 'none' }, 0.5);
      off(face, 1.13);
      words('.s-bowl', 0.9); note('.s-bowl', 1.12);
      // the prize falls in from above while both masks look on. Nobody who plays puts anything in
      if (mine) [q('.drop-l'), q('.drop-r')].forEach((c, k) => tl.fromTo(c, { y: 0 }, { y: () => H() * 0.12, duration: 0.24, stagger: 0.03, ease: 'power1.in' }, 1.2 + k * 0.26).fromTo(c, { opacity: 0 }, { keyframes: { opacity: [0, 1, 1, 0] }, duration: 0.24, stagger: 0.03, ease: 'none' }, 1.2 + k * 0.26));
      else tl.fromTo(q('.drop-l'), { left: i => `${61.5 + i * 1.3}%`, top: '0%', autoAlpha: 0 }, { keyframes: { top: ['0%', '3%', '9%', '15%'], autoAlpha: [0, 1, 1, 0] }, duration: 0.24, stagger: 0.03, ease: 'power1.in' }, 1.2)
        .fromTo(q('.drop-r'), { left: i => `${70.5 - i * 1.3}%`, top: '0%', autoAlpha: 0 }, { keyframes: { top: ['0%', '3%', '9%', '15%'], autoAlpha: [0, 1, 1, 0] }, duration: 0.24, stagger: 0.03, ease: 'power1.in' }, 1.46);
      tl.fromTo(q('.fire'), { scale: 0.8, opacity: 0.35 }, { scale: 1.2, opacity: 0.9, duration: 0.5 }, 1.34);
      // 3. through the fire and out over the arena
      bye('.s-bowl', 1.94);
      tl.to(q('.bowl .cam'), { scale: mine ? 2 : 5, duration: 0.42, ease: 'power3.in' }, 1.94).to(q('.bowl .fg'), { scale: 3.4, yPercent: 60, duration: 0.3, ease: 'power2.in' }, 1.94)
        .fromTo(q('.flash'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.1, ease: 'none' }, 2.26)
        .to(q('.flash'), { autoAlpha: 0, duration: 0.14, ease: 'none' }, 2.37)
        .fromTo(q('.s-arena .cam'), { scale: mine ? 1.4 : 1.8 }, { scale: 1, duration: 0.6, ease: 'power3.out' }, 2.34)
        .fromTo(q('.s-arena .fg'), { scale: 2.4 }, { scale: 1, duration: 0.8, ease: 'power3.out' }, 2.34);
      on(arena, 2.36); off(bowl, 2.36);
      words('.s-arena', 2.5); note('.s-arena', 2.7);
      // they go for each other
      const step = q('.s-arena .scene')[0].clientWidth * 0.058;
      if (mine) tl.fromTo(q('.tag-l'), { x: 0, rotation: -8 }, { x: step, rotation: 10, duration: 0.5, ease: 'power2.in' }, 2.95).fromTo(q('.tag-r'), { x: 0, rotation: 8 }, { x: -step, rotation: -10, duration: 0.5, ease: 'power2.in' }, 2.95);
      else tl.fromTo(q('.tag-l'), { left: '37.5%', rotation: -8 }, { left: '43.5%', rotation: 10, duration: 0.5, ease: 'power2.in' }, 2.95)
        .fromTo(q('.tag-r'), { left: '57%', rotation: 8 }, { left: '51.5%', rotation: -10, duration: 0.5, ease: 'power2.in' }, 2.95);
      bye('.s-arena', 3.2);
      // 4. the camera keeps going, the arena falls away out of focus and the winner steps up in front of it
      tl.to(q('.s-arena h3 i'), { yPercent: -130, duration: 0.25, ease: 'power2.in', immediateRender: false }, 3.14)
        .to(q('.s-arena .cam'), { scale: mine ? 1.4 : 1.7, duration: 1.3, ease: 'power1.inOut' }, 3.12).to(q('.s-arena .fg'), { scale: 2.6, yPercent: 60, duration: 0.5, ease: 'power2.in' }, 3.12)
        .to(q('.tag-l, .tag-r'), { autoAlpha: 0, duration: 0.15 }, 3.42)
        .fromTo(q('.s-win .shade'), { opacity: 0 }, { opacity: 1, duration: 0.4, ease: 'none' }, 3.36)
        .fromTo(q('.s-win .foe'), { yPercent: 105, scale: 1.25 }, { yPercent: 0, scale: 1, duration: 0.65, ease: 'power3.out' }, 3.38)
        .fromTo(q('.won'), { yPercent: 60, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.3, ease: 'power3.out' }, 3.56)
        .fromTo(q('.rain i'), { y: () => -H() * 0.2, rotation: 0 }, { y: () => H() * 1.2, rotation: 260, duration: 0.9, stagger: { each: 0.035, from: 'random' }, ease: 'power1.in' }, 3.5);
      on(win, 3.36);
      words('.s-win', 3.66); note('.s-win', 3.9);
      tl.to({}, { duration: 0.5 }, 4.4);
      const sum = q('.sum')[0], won = q('.won b')[0];
      // on a phone the sum on the cup stands there from the start: it is part of the painting, and the whole painting would be drawn again for every step of it
      const tell = (t: number) => { setFight(t > 2.85); if (!mine) show(sum, ramp(t, 1.36, pays.current / 2) + ramp(t, 1.62, pays.current / 2)); show(won, ramp(t, 3.6, pays.current)); };
      const stop = mine ? ride(tl, held.trigger) : () => {};
      if (mine) follow(held.trigger, p => { const t = p * tl.duration(); tell(t); stage.classList.toggle('pours', t > 1.1 && t < 1.9); stage.classList.toggle('rains', t > 3.4 && t < 4.75); }); else tl.eventCallback('onUpdate', () => tell(tl.time()));
      if (!mine) gsap.to(q('.breathe'), { opacity: 0.6, duration: 0.9, repeat: -1, yoyo: true, ease: 'sine.inOut', scrollTrigger: { trigger: stage, start: 'top bottom', end: '+=560%', toggleActions: 'play pause resume pause' } });
      return () => { stop(); el.current?.classList.remove('pinned'); q('.sum')[0].textContent = amount(pays.current); q('.won b')[0].textContent = amount(pays.current); };
    });
  }, { scope: el });

  return (
    <section ref={el} id="match" className="match">
      <Lines v={[33, 50]} h={[22]} />
      <div className="track"><div className="trip"><div data-deep>
        <h2 className="sr">How a cup works</h2>
        <div className="shot s-face">
          <div className="half l"><Upright name="city-coral"><img {...wide('city-coral')} width={1344} height={756} alt="" loading="lazy" /></Upright></div>
          <div className="half r"><Upright name="city-teal"><img {...wide('city-teal')} width={1344} height={756} alt="" loading="lazy" /></Upright></div>
          <h3><span><i>Enter</i></span> <span><i>the cup</i></span></h3>
          <div className="foe l"><img {...tall('king-cut')} width={1024} height={1024} alt="The King, in a crown and a black and gold mask, holding up a coin" loading="lazy" /></div>
          <div className="foe r"><img {...tall('brawler-cut')} width={1024} height={1134} alt="The Brawler, with a steel fist and a cracked mask" loading="lazy" /></div>
          <Note>Pick your game and take one of the {PLACES} places. It is free. Cups start every evening, and the draw decides who you play.</Note><i className="fog" />
        </div>
        <div className="shot s-bowl">
          <Scene name="bowl" phone="bowl" fx={0.66} alt="A giant burning cup standing on mountains above the clouds" words={<h3><span><i>See the</i></span> <span><i>prize</i></span></h3>}>
            <div className="breathe"><i className="fire" /></div>
            <b className="sum" aria-hidden="true">{amount(prize)}</b>
            <Mask className="flip giver-l" finish="king" eye={GOLD} /><Mask className="giver-r" finish="brawler" eye={CYAN} />
            {COINS.map(i => <i key={i} className="coin drop-l" style={{ ['--i' as string]: i }} />)}{COINS.map(i => <i key={i} className="coin drop-r" style={{ ['--i' as string]: 4.6 - i }} />)}
          </Scene>
          <i className="veil" />
          <Note>Every cup has one prize, {coins(prize)}, set before anybody enters. It stays the same however many people play. Coins can&rsquo;t be withdrawn. You use them to enter some events.</Note>
        </div>
        <div className="shot s-arena">
          <Scene name="arena" phone="arena" fx={0.5} alt="Two fighters facing each other in a stone arena chained between cliffs" words={<h3><span><i>Play your</i></span> <span><i>game</i></span></h3>}>
            <div className="tag-l"><Mask className="flip" finish="king" eye={GOLD} mood={fight ? 'angry' : 'calm'} /></div><div className="tag-r"><Mask finish="brawler" eye={CYAN} mood={fight ? 'angry' : 'calm'} /></div>
          </Scene>
          <Note>You get the other player&rsquo;s in-game name, play on your own phone or console, and record it. Win and you go through. Lose and you are out.</Note>
        </div>
        <div className="shot s-win">
          <i className="shade" data-fade />
          <div className="foe r"><img {...tall('brawler-cut')} width={1024} height={1134} alt="" loading="lazy" /></div>
          <div className="rain" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} className="coin" style={{ left: `${(i * 37 + 6) % 97}%`, scale: String(0.8 + ((i * 7) % 5) * 0.28) }} />)}</div>
          <div className="over" data-fade><div className="prize"><p className="won" aria-hidden="true"><b>{amount(prize)}</b><small>coins</small></p><h3><span><i>Winner takes</i></span> <span><i>the cup</i></span></h3></div>
          <Note>The last player standing gets the whole prize. If two players disagree about a score, a referee checks the recordings.</Note></div>
        </div>
        <i className="flash" aria-hidden="true" />
        <Cuts />
      </div></div></div>
    </section>
  );
}
