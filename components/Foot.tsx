'use client';
import { useRef, useState } from 'react';
import { gsap, ScrollTrigger, ScrollSmoother, useGSAP, close, lag, arrive, own, PIN } from '../lib/motion';
import { FIGHTERS } from '../lib/data';
import { Mask, Wordmark } from './Eyes';
import Scene, { Cuts, Lines } from './Scene';

// where each ghost stands behind the name: left %, how high it peeks, size, lean
const SPOTS = [[0.5, 14, 1, -9], [14.5, 2, 0.9, 5], [28, 9, 1.08, -4], [43, 0, 1, 3], [57, 10, 0.94, -6], [70.5, 1, 1.06, 6], [85, 12, 0.96, 9]];

export default function Foot() {
  const el = useRef<HTMLElement>(null), [near, setNear] = useState(-1);
  useGSAP(() => {
    gsap.matchMedia().add(PIN, () => {
      // the city starts as a card and opens to fill the screen. Then it stays put: the words rise at the bottom,
      // and the red card slides up over the city while it sinks into the dark. Nothing ever passes under the menu.
      const q = gsap.utils.selector(el), town = q('.town')[0] as HTMLElement, base = q('.base')[0] as HTMLElement;
      const pop = () => gsap.from(q('.peeker'), { yPercent: 115, duration: 0.8, ease: 'back.out(1.7)', stagger: { each: 0.07, from: 'center' }, scrollTrigger: { trigger: q('.name')[0], start: 'top 70%', toggleActions: 'play none none reverse' } });
      // on a phone the red card follows straight on, so the page ends with the words and the button standing over the city
      if (own()) {
        gsap.timeline({ scrollTrigger: { trigger: q('.call')[0], start: 'top 84%', toggleActions: 'play none none reverse' } }).from(q('.call h2 i'), { yPercent: 130, duration: 0.7, stagger: 0.09, ease: 'power3.out' }, 0).from(q('.meet'), { y: 40, autoAlpha: 0, duration: 0.5, ease: 'power3.out' }, 0.25);
        pop(); return;
      }
      el.current!.classList.add('pinned');
      arrive(town);
      gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: town, start: 'top bottom', end: 'top top', scrub: close() } })
        .fromTo(q('.night .cam'), { scale: 1.16 }, { scale: 1.05 }, 0).fromTo(q('.night .fg'), { scale: 1.5 }, { scale: 1.1 }, 0);
      // the pin holds the box around the city, so it never fights with the city's own opening
      // (on a phone the browser holds it, see hold in lib/motion.ts)
      if (!ScrollSmoother.get()) town.parentElement!.classList.add('stays');
      else ScrollTrigger.create({ trigger: town.parentElement, start: 'top top', endTrigger: base, end: 'bottom bottom', pin: true, pinSpacing: false });
      gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: town, start: 'top 55%', end: '+=85%', scrub: lag() } })
        .to(q('.night .cam'), { scale: 1, duration: 1 }, 0).to(q('.night .fg'), { scale: 1, duration: 1 }, 0)
        .fromTo(q('.call h2 i'), { yPercent: 130 }, { yPercent: 0, duration: 0.45, stagger: 0.1, ease: 'power3.out' }, 0.05).fromTo(q('.meet'), { y: 50, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.3, ease: 'power3.out' }, 0.4);
      gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: base, start: 'top bottom', end: 'bottom bottom', scrub: lag() } })
        .to(q('.call'), { y: () => -innerHeight * 0.12, autoAlpha: 0, duration: 0.45, ease: 'power1.in' }, 0)
        .to(q('.night .cam'), { scale: 0.94, duration: 1 }, 0).fromTo(q('.town .deep'), { opacity: 0 }, { opacity: 0.3, duration: 1 }, 0);
      // the ghosts pop up from behind the name
      pop();
      return () => el.current?.classList.remove('pinned');
    });
  }, { scope: el });
  return (
    <footer ref={el} id="end" className="foot">
      <Lines v={[31, 50]} h={[22]} />
      <div className="stay"><div className="town">
        <Scene name="night" fx={0.56} soft phone="night-soft" alt="Two people on a rooftop at night, looking over a city on the water with a giant fallen mask in the lagoon" />
        <i className="hush" /><i className="hush deep" />
        <div className="call"><h2><span><i>There is</i></span> <span><i>a cup</i></span> <span><i>tonight</i></span></h2><a className="cut big meet" href="/join">See who is in</a></div>
        <Cuts />
      </div></div>
      <div className="base">
      <div className="name">
        <div className="peekers" aria-hidden="true" onPointerLeave={() => setNear(-1)}>
          {FIGHTERS.map((f, i) => { const [x, y, s, r] = SPOTS[i]; return <div key={f.name} className="peeker" style={{ left: `${x}%`, top: `${y / 100}em`, zIndex: i % 2 }} onPointerEnter={() => setNear(i)}><Mask finish={f.mask} eye={f.eye} mood={near === i ? 'happy' : 'calm'} style={{ scale: String(s), rotate: `${r}deg` }} /></div>; })}
        </div>
        <Wordmark />
      </div>
      <div className="small"><p>18 and over only. GhostCup is free to play. Coins you win can't be bought, withdrawn or turned into money. Not connected to the games named here.</p></div>
      </div>
    </footer>
  );
}
