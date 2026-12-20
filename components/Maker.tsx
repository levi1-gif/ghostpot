'use client';
import { useEffect, useRef, useState } from 'react';
import { gsap, useGSAP, travel, MOVE } from '../lib/motion';
import { FIGHTERS, SCENE_OF } from '../lib/data';
import { DECK } from '../lib/deck';
import { BACKS, EYES, HOW_MANY, MOODS, MOOD_NAMES, SKINS, anyLook, ownLook, toCode, type Look } from '../lib/look';
import { api, draft, me, next, said } from '../lib/me';
import { cardPicture } from '../lib/picture';
import { Eyes, Mask } from './Eyes';
import Ghost from './Ghost';
import Scene from './Scene';

const TABS: [keyof Look, string][] = [['body', 'Fighter'], ['skin', 'Skin'], ['mask', 'Mask'], ['eye', 'Eyes'], ['mood', 'Mood'], ['back', 'Background']];
const same = (a: Look, b: Look) => TABS.every(([k]) => a[k] === b[k]);

// Pick a ghost: swipe through the ready ones, or press Surprise me, and wear the one you like. Everything that can be changed on it waits behind one small button.
// The card is always the real thing: what you see is what other players see.
export default function Maker() {
  const el = useRef<HTMLElement>(null), who = me.use(), { name: scene, fx, alt } = SCENE_OF['/characters'];
  const [look, setLook] = useState<Look>(ownLook(0)), [tab, setTab] = useState<keyof Look>('body'), [busy, setBusy] = useState(false), [saving, setSaving] = useState(false), [wrong, setWrong] = useState(''), [parts, setParts] = useState(false), [at, setAt] = useState(-1), own = useRef(false), from = useRef<number | null>(null);
  const worn = !!who && same(who.look, look), name = who?.name ?? FIGHTERS[look.body].name;
  // start from what they are wearing, unless they have already begun to change something
  useEffect(() => { const l = draft.get() ?? who?.look; if (l && !own.current) setLook(l); }, [who?.id]);   // eslint-disable-line
  const set = (k: keyof Look, v: number) => { own.current = true; setLook(l => ({ ...l, [k]: v })); };

  useGSAP(() => {
    if (!matchMedia(MOVE).matches) return;
    gsap.from('.maker .back .words i', { yPercent: 120, duration: 0.9, stagger: 0.08, ease: 'expo.out', delay: 0.15 });
    gsap.from('.big', { xPercent: 18, rotation: 5, autoAlpha: 0, duration: 1, ease: 'expo.out', delay: 0.1 });
  }, { scope: el });

  // a new mask drops in and locks on, a new fighter steps in from the side
  const was = useRef(look), shuffling = useRef(false);
  useGSAP(() => {
    const old = was.current; was.current = look;
    if (!matchMedia(MOVE).matches || shuffling.current) return;
    if (old.body !== look.body) gsap.fromTo('.big .duelist', { xPercent: 26, autoAlpha: 0 }, { xPercent: 0, autoAlpha: 1, duration: 0.5, ease: 'power3.out' });
    else if (old.mask !== look.mask) gsap.timeline().fromTo('.big .fits', { yPercent: -150, rotation: -50 }, { yPercent: 0, rotation: 0, duration: 0.36, ease: 'power3.in' }).fromTo('.big', { y: 0 }, { keyframes: { y: [0, 9, 0] }, duration: 0.24, ease: 'none' });
    if (old.eye !== look.eye) gsap.fromTo('.big .neon', { opacity: 0.1 }, { keyframes: { opacity: [0.1, 1, 0.35, 1] }, duration: 0.4, ease: 'none' });
  }, { dependencies: [look], scope: el });

  // the next ready ghost, or the one before
  const step = (by: number) => { const n = (((at < 0 && by < 0 ? 0 : at) + by) % DECK.length + DECK.length) % DECK.length; own.current = true; setAt(n); setLook(DECK[n]); if (matchMedia(MOVE).matches) gsap.fromTo('.big', { x: by * 90, rotation: by * 5 }, { x: 0, rotation: 0, duration: 0.45, ease: 'power3.out', clearProps: 'transform' }); };
  const surprise = () => {
    own.current = true;
    if (!matchMedia(MOVE).matches) return setLook(anyLook());
    let n = 0; shuffling.current = true; setBusy(true);
    const t = setInterval(() => {
      setLook(anyLook());
      if (++n < 9) return;
      clearInterval(t); setBusy(false); setTimeout(() => { shuffling.current = false; }, 60);
      gsap.fromTo('.big', { scale: 1.07 }, { scale: 1, duration: 0.7, ease: 'elastic.out(1,.5)' });
    }, 85);
  };
  const wear = async () => {
    if (who) {
      setBusy(true); setWrong('');
      try { await api('me/ghost', { look: toCode(look) }, 'PUT'); } catch (e) { return setWrong(said(e)); } finally { setBusy(false); }
      draft.set(null); me.set({ ...who, look }); if (matchMedia(MOVE).matches) gsap.fromTo('.big', { scale: 1.06 }, { scale: 1, duration: 0.8, ease: 'elastic.out(1,.45)' }); }
    else { draft.set(look); next.set('/characters'); travel('/enter'); }
  };
  const keep = async () => {
    setSaving(true);
    try {
      const b = await cardPicture(look, name); if (!b) return;
      const a = document.createElement('a'), u = URL.createObjectURL(b);
      a.href = u; a.download = `${name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-')}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000);
    } finally { setSaving(false); }
  };

  const part = (k: keyof Look, i: number) => {
    if (k === 'body') return <img className="thumb" src={`/art/${FIGHTERS[i].art}.webp`} width={1024} height={1024} alt="" style={{ background: FIGHTERS[i].ground }} />;
    if (k === 'skin') return <i className="dot" style={{ background: SKINS[i].dot }} />;
    if (k === 'mask') return <Mask finish={FIGHTERS[i].mask} eye={EYES[look.eye].c} />;
    if (k === 'eye') return <i className="dot neonly" style={{ ['--eye' as string]: EYES[i].c }} />;
    if (k === 'mood') return <span className="moody" style={{ ['--eye' as string]: EYES[look.eye].c }}><Eyes mood={MOODS[i]} /></span>;
    return <i className="view" style={{ background: BACKS[i].css }} />;
  };
  const names: Record<keyof Look, string[]> = { body: FIGHTERS.map(f => f.name), skin: SKINS.map(s => s.name), mask: FIGHTERS.map(f => f.name.replace('The ', '')), eye: EYES.map(e => e.name), mood: MOOD_NAMES, back: BACKS.map(b => b.name) };

  return (
    <main ref={el} className="app maker">
      <div className="back"><Scene name={scene} fx={fx} alt={alt} now words={<h1><span><i>Pick your</i></span> <span><i>ghost</i></span></h1>} /></div>
      <div className="bench">
        <div className="turner" onPointerDown={e => { from.current = e.clientX; }} onPointerUp={e => { const d = e.clientX - (from.current ?? e.clientX); from.current = null; if (Math.abs(d) > 40) step(d < 0 ? 1 : -1); }}>
          <button type="button" className="turn" aria-label="The ghost before" onClick={() => step(-1)} disabled={busy}><svg viewBox="0 0 12 20" aria-hidden="true"><path d="M10 2 2 10l8 8" /></svg></button>
          <Ghost className="big" look={look} name={name} sub={worn ? 'You are wearing this' : 'Not worn yet'} lit />
          <button type="button" className="turn" aria-label="The next ghost" onClick={() => step(1)} disabled={busy}><svg viewBox="0 0 12 20" aria-hidden="true"><path d="m2 2 8 8-8 8" /></svg></button>
        </div>
        <div className="sheet">
          <button className="cut big" type="button" onClick={wear} disabled={worn || busy || who === undefined}>{worn ? 'You are wearing it' : 'Wear this ghost'}</button>
          <button className="cut dark" type="button" onClick={surprise} disabled={busy}>Surprise me</button>
          {wrong && <p className="wrong" role="alert">{wrong}</p>}
          <button className="plain" type="button" aria-expanded={parts} onClick={() => setParts(!parts)}>{parts ? 'Hide the parts' : 'Change the mask, eyes or skin'}</button>
          {parts && <div className="all-parts">
            <div className="chips tabs" role="group" aria-label="What to change">{TABS.map(([k, n]) => <label key={k}><input type="radio" name="tab" checked={tab === k} onChange={() => setTab(k)} /><span>{n}</span></label>)}</div>
            <fieldset className={`parts p-${tab}`} key={tab}><legend>{names[tab][look[tab]]}</legend>{names[tab].map((n, i) => <label key={n} title={n}><input type="radio" name={tab} checked={look[tab] === i} onChange={() => set(tab, i)} aria-label={n} />{part(tab, i)}</label>)}</fieldset>
            <p className="tip">{HOW_MANY.toLocaleString('en')} different ghosts. <button className="plain" type="button" onClick={keep} disabled={busy || saving}>{saving ? 'Painting it' : 'Save the picture'}</button></p>
          </div>}
        </div>
      </div>
    </main>
  );
}
