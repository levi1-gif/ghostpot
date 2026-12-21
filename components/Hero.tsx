'use client';
import { useRef, useState } from 'react';
import { gsap, ScrollTrigger, useGSAP, follow, hold, lag, opened, own, ride, MOVE, SMALL, WIDE } from '../lib/motion';
import { DECK } from '../lib/deck';
import { GAMES } from '../lib/data';
import { useShelf } from '../lib/me';
import { BACKS } from '../lib/look';
import Portrait from './Portrait';
import Scene, { Cuts, Lines } from './Scene';

// How far a card stands from the middle (in cards) and how big it is, by its place in the fan.
// Far enough apart that every face shows, and all standing on one line. CLEAR is the space, in pixels, the fan leaves before the lines on both sides.
const FAR = [0, 0.74, 1.36, 1.9, 2.36, 2.72, 3], SIZE = [1, 0.84, 0.72, 0.63, 0.56, 0.51, 0.47], N = DECK.length, CLEAR = 24;
const wrap = (d: number) => ((((d + N / 2) % N) + N) % N) - N / 2;
const along = (list: number[], d: number) => { const i = Math.min(Math.floor(d), list.length - 2); return list[i] + (list[i + 1] - list[i]) * Math.min(d - i, 1); };

// A fan of ghosts in front of the city, dealing themselves round. As you scroll, the fan closes into the one in the middle
// and you move into the city.
export default function Hero() {
  const el = useRef<HTMLElement>(null), deal = useRef<(to: number) => void>(() => {}), [front, setFront] = useState(0), { hidden } = useShelf();

  useGSAP(() => {
    const q = gsap.utils.selector(el), cards = q('.fan .card') as HTMLElement[], s = { at: 0, open: 1 };
    // on a computer the card settles in the middle of the two lines around the words
    const middle = (e: HTMLElement) => e.offsetTop + e.offsetHeight / 2;
    const fan = q('.fan')[0] as HTMLElement, lines = q('.opening > .lines')[0] as HTMLElement;
    // the fan fills the space between the lines: as many cards as fit without hiding each other's faces, the last one ending CLEAR before the line.
    // Measured only when a size changes, because measuring on every frame makes the browser lay the page out again each time
    let w = 1, reach = 1, off = 0, last = 1;
    const tight = (n: number) => (reach - SIZE[n] / 2) / FAR[n];
    const measure = () => { w = cards[0].offsetWidth; reach = (lines.offsetWidth / 2 - CLEAR) / w; off = lines.offsetLeft + lines.offsetWidth / 2 - fan.offsetLeft - fan.offsetWidth / 2; last = Math.floor(N / 2); while (last > 1 && tight(last) < 0.82) last--; };
    const draw = () => {
      cards.forEach((c, i) => {
        // a card past the last place stays inside and fades where it stands
        const d = wrap(i - s.at), a = Math.abs(d), size = along(SIZE, a), far = a > last ? reach - size / 2 : along(FAR, a) * tight(last);
        c.style.transform = `translate3d(${((Math.sign(d) * far * w + off) * s.open).toFixed(1)}px,0,0) scale(${(1 + (size - 1) * (0.5 + s.open * 0.5)).toFixed(4)})`;
        const seen = gsap.utils.clamp(0, 1, 1 - (a - last) * 2); c.style.opacity = String(seen); c.style.visibility = seen ? '' : 'hidden'; c.style.zIndex = String(50 - Math.round(a * 4));
      });
      setFront(((Math.round(s.at) % N) + N) % N);
    };
    const again = () => { measure(); draw(); }; again();
    const fit = new ResizeObserver(again); fit.observe(lines); fit.observe(fan);
    gsap.matchMedia().add({ move: MOVE, small: SMALL, wide: WIDE }, c => {
      if (!c.conditions!.move) return;
      const small = !!c.conditions!.small, stage = q('.stage')[0];
      let alive = true;
      el.current!.classList.add('pinned');
      const turn = (to: number) => { gsap.to(s, { at: to, duration: 0.9, ease: 'power3.inOut', overwrite: 'auto', onUpdate: draw }); };
      deal.current = i => { const now = Math.round(s.at); turn(now + wrap(i - now)); };

      const mine = own(), held = hold(stage as HTMLElement, 1.5, 1), t = gsap.timeline({ defaults: { ease: 'none' }, ...(mine ? { paused: true } : { scrollTrigger: { ...held, scrub: lag(), onRefresh: again } }) });
      if (!mine) t.fromTo(s, { open: 1 }, { open: 0, duration: 0.36, ease: 'power2.inOut', immediateRender: false, onUpdate: draw }, 0.04);
      t.to(q('h1, .lede > :not(.ln)'), { y: -70, autoAlpha: 0, duration: 0.24, ease: 'power1.in' }, 0).to(q('.opening > .lines .ln, .lede > .ln'), { scale: 0, duration: 0.24, ease: 'power1.in' }, 0)
        .fromTo(q('.cam'), { scale: 1 }, { scale: small ? 1.2 : 1.28, duration: 0.9, ease: 'power1.inOut' }, 0).fromTo(q('.scene .fg'), { scale: 1, yPercent: 0 }, { scale: 1.45, yPercent: 9, duration: 0.9, ease: 'power1.inOut' }, 0)
        .fromTo(q('.dim'), { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.36)
        .to(q('.fan'), { x: () => (small ? 0 : innerWidth * 0.22), y: () => (small ? -innerHeight * 0.12 : middle(q('.about')[0]) - middle(q('.fan')[0])), scale: small ? 1 : 0.88, duration: 0.44, ease: 'power2.inOut' }, 0.36)
        .fromTo(q('.about .ln.h'), { scaleX: 0 }, { scaleX: 1, duration: 0.3, stagger: 0.05, ease: 'power2.out' }, 0.64).fromTo(q('.about .ln.v'), { scaleY: 0 }, { scaleY: 1, duration: 0.3, ease: 'power2.out' }, 0.68).fromTo(q('.about .cross'), { scale: 0 }, { scale: 1, duration: 0.1 }, 0.86)
        .fromTo(q('.about > :not(.lines)'), { y: 60, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.2, stagger: 0.05, ease: 'power3.out' }, 0.72).to({}, { duration: 0.22 });
      // on a phone the fan keeps dealing itself round until you scroll, so only its closing is still done here
      const off = mine ? ride(t, held.trigger) : () => {};
      // On a phone the page scrolls ahead of the script, so cards redrawn on every step of the scroll arrive a moment late each time and seem to shake.
      // There the fan closes in one move of its own once the page starts to go, and opens again back at the top (a small gap between the two, so a wobbling thumb does not set it going)
      let closed = false;
      const fold = (to: boolean) => { if (to === closed) return; closed = to; gsap.to(s, { open: to ? 0 : 1, duration: 0.6, ease: 'power2.inOut', overwrite: 'auto', onUpdate: draw }); };
      if (mine) follow(held.trigger, p => { const at = p * t.duration(); el.current?.classList.toggle('city-in', at > 0.2); if (at > 0.06) fold(true); else if (at < 0.02) fold(false); });

      // every few seconds the next ghost steps forward, until you start scrolling
      const next = gsap.delayedCall(2.8, () => { if ((mine ? scrollY < 8 : t.scrollTrigger!.progress < 0.01) && !document.hidden) turn(Math.round(s.at) + 1); next.restart(true); }).pause();
      const seen = ScrollTrigger.create({ trigger: el.current, start: 'top bottom', end: 'bottom top', onToggle: v => next.paused(!v.isActive) });
      const intro = gsap.timeline({ paused: true, defaults: { ease: 'expo.out' } })
        .from(q('.hand'), { yPercent: 60, scale: 0.8, duration: 1.1 }, 0).from(q('.hand'), { autoAlpha: 0, duration: 0.2, ease: 'none' }, 0)
        .fromTo(s, { open: 0 }, { open: () => (closed ? 0 : 1), duration: 1.3, onUpdate: draw, immediateRender: false }, 0.15)
        .from(q('h1 i'), { yPercent: 110, duration: 1, stagger: 0.09 }, 0.1).from(q('.lede > :not(.ln)'), { y: 24, autoAlpha: 0, duration: 0.8, stagger: 0.07 }, 0.35)
        .from(q('.opening > .lines .ln'), { scaleX: 0, duration: 1.1, ease: 'expo.inOut' }, 0.2).from(q('.lede > .ln'), { scaleY: 0, duration: 0.9, ease: 'expo.inOut' }, 0.4);
      opened.then(() => { if (alive) { intro.play(); if (seen.isActive) next.paused(false); } });
      return () => { alive = false; off(); next.kill(); el.current?.classList.remove('pinned'); s.open = 1; again(); };
    });
    return () => fit.disconnect();
  }, { scope: el });

  return (
    <section ref={el} id="mask" className="hero">
      <div className="stage"><div className="opening" data-deep>
        <div className="vista"><Scene name="city" fx={0.56} alt="A city on the water at sunset, with a giant fallen mask in the lagoon" now phone="city" /><i className="dim" data-fade /></div>
        <Lines h={[100]} />
        <h1><span><i>Compete.</i></span> <span><i>Stream it.</i></span> <span><i>Stay masked.</i></span></h1>
        <div className="lede"><i className="ln v" />
          <p>Esports for everybody. Play {GAMES.filter((_, i) => !hidden.includes(i)).map(g => g.name).join(', ')} or any game you like, 1v1 or with a team. Enter free cups, stream your matches here, and let people watch.</p>
          <div><a className="cut big" href="/play">Enter a cup</a><a className="plain" href="/watch">Watch a match</a></div>
        </div>
        <div className="fan" aria-hidden="true"><div className="hand">
          {DECK.map((l, i) => <div key={i} className={i === front ? 'card near' : 'card'} onClick={() => deal.current(i)}><div className="face" style={{ background: BACKS[l.back].css }}><Portrait look={l} /></div></div>)}
        </div></div>
        <div className="about" data-fade><Lines v={[56]} h={[0, 100]} />
          <h2>Everyone sees the mask. Players never see your email.</h2>
          <p>You play as a ghost. People see your ghost name, your mask and your record. Want to be known? Add your own links to your profile. Anyone with more than one account will be banned, and anyone who tries to cheat will be suspended for a period of time.</p>
        </div>
        <Cuts />
      </div></div>
    </section>
  );
}
