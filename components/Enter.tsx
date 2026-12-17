'use client';
import { useEffect, useRef, useState } from 'react';
import { gsap, useGSAP, travel, MOVE } from '../lib/motion';
import { tall } from '../lib/art';
import { FIGHTERS, SCENE_OF } from '../lib/data';
import { EYES, bodyArt, SKINS, ownLook, toCode, type Look } from '../lib/look';
import { api, begin, draft, me, next, said } from '../lib/me';
import { LONGEST, NAME, ghostName, isGhostName, tidy } from '../lib/names';
import { Mask } from './Eyes';
import Scene from './Scene';
import Terms from './Terms';

// why Google sent somebody back without signing them in
const OOPS: Record<string, string> = { google: 'Google did not finish the sign in. Try again.', state: 'That sign in took too long or started in another browser. Try again.', unknown: 'We do not know that Google account yet. Sign up first.', taken: 'Somebody already wears that name. Try another one.', keep: 'There was no guest ghost to keep. Sign up instead.' };

const G = () => <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.66-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.09 3.57-5.16 3.57-8.81z" /><path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.87-3c-1.08.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A12 12 0 0 0 12 24z" /><path fill="#FBBC05" d="M5.27 14.29A7.2 7.2 0 0 1 4.89 12c0-.8.14-1.57.38-2.29V6.62H1.29a12 12 0 0 0 0 10.76l3.98-3.09z" /><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z" /></svg>;

// Sign up and sign in. Choosing a mask puts it on the fighter's face.
export default function Enter() {
  const el = useRef<HTMLElement>(null), terms = useRef<HTMLDialogElement>(null), who = me.use(), google = !!begin.use()?.google, { name: scene, fx, alt } = SCENE_OF['/enter'];
  const [isNew, setNew] = useState(true), [name, setName] = useState(''), [look, setLook] = useState<Look>({ ...ownLook(0), back: 7 }), [adult, setAdult] = useState(false), [agree, setAgree] = useState(false);
  const [wrong, setWrong] = useState(''), [leaving, setLeaving] = useState(''), [sure, setSure] = useState(false), mask = look.mask, f = FIGHTERS[mask], eye = EYES[look.eye].c, skin = SKINS[look.skin].art, inside = !!who && !leaving;
  useEffect(() => {
    setName(ghostName()); const made = draft.get(); if (made) setLook(made);
    const oops = new URLSearchParams(location.search).get('oops');
    if (oops) { setWrong(OOPS[oops] ?? OOPS.google); history.replaceState(history.state, '', '/enter'); }
  }, []);
  useEffect(() => { if (who) { setName(who.name); setLook(who.look); } }, [who?.id]);   // eslint-disable-line

  // the mask drops in from above and locks on, like in the opening
  const first = useRef(true);
  useGSAP(() => {
    if (!matchMedia(MOVE).matches) return;
    const slow = first.current; first.current = false;
    gsap.timeline({ delay: slow ? 0.5 : 0 }).fromTo('.on-face', { y: '-70svh', rotation: -120 }, { y: 0, rotation: 0, duration: 0.46, ease: 'power3.in' }, 0)
      .fromTo('.on-face .painted', { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'none' }, 0.5)
      .fromTo('.figure', { scale: 1 }, { keyframes: { scale: [1, 1.03, 1] }, duration: 0.3, ease: 'none' }, 0.45);
  }, { dependencies: [mask], scope: el });
  useGSAP(() => {
    if (!matchMedia(MOVE).matches) return;
    gsap.from('.gate h1 i', { yPercent: 120, duration: 0.9, stagger: 0.08, ease: 'expo.out', delay: 0.15 });
    gsap.from('.figure', { xPercent: 12, autoAlpha: 0, duration: 1, ease: 'expo.out', delay: 0.1 });
  }, { scope: el });
  useGSAP(() => { if (matchMedia(MOVE).matches) gsap.from('.gate .sheet > *', { y: 26, autoAlpha: 0, duration: 0.5, stagger: 0.05, ease: 'power3.out', clearProps: 'transform,opacity,visibility' }); }, { dependencies: [isNew, inside], scope: el });

  const n = tidy(name), form = () => ({ name: n, look: toCode(look), adult, terms: agree });
  const ready = (guest: boolean) => {
    const no = !NAME.test(n) ? 'Your ghost name needs 3 to 16 letters or numbers.' : guest && !isGhostName(n) ? 'Guests wear one of our names. Press New name until you find yours, or sign up with Google to write your own.' : !adult ? 'You must be 18 or older to play.' : !agree ? 'Please agree to the terms first.' : '';
    setWrong(no); return !no;
  };
  const on = () => { const to = next.get() ?? '/play'; next.set(null); return to; };
  // in with nothing but a mask
  const asGuest = async () => {
    if (!ready(true)) return;
    setLeaving('guest');
    try { await api('auth/guest', form()); await me.refresh(); draft.set(null); const to = on(); setTimeout(() => travel(to), matchMedia(MOVE).matches ? 900 : 0); }
    catch (e) { setWrong(said(e)); setLeaving(''); }
  };
  // off to Google and back. mode keep turns a guest into a real account with the same ghost
  const withGoogle = async (mode: 'up' | 'in' | 'keep') => {
    if (mode === 'up' && !ready(false)) return;
    setLeaving('google'); setWrong('');
    try { const { url } = await api<{ url: string }>('auth/google', { mode, ...form(), next: next.get() ?? '/play' }); draft.set(null); next.set(null); location.assign(url); }
    catch (e) { setWrong(said(e)); setLeaving(''); }
  };
  const out = async () => {
    if (who?.kind === 'guest' && !sure) return setSure(true);
    try { await api('auth/out', {}); } catch { /* already out */ }
    setSure(false); setWrong(''); await me.refresh(); setName(ghostName());
  };

  return (
    <main ref={el} className="app enter city-ground">
      <div className="back"><Scene name={scene} fx={fx} alt={alt} now /></div>
      <div className="figure" aria-hidden="true"><img {...tall(bodyArt(look.body).slice(5, -5))} width={1024} height={1024} alt="" />{skin && <img className="tone" src={`/art/${FIGHTERS[look.body].art}-${skin}.webp`} width={1024} height={1024} alt="" />}<Mask className="on-face" key={mask} finish={f.mask} eye={eye} mood={leaving ? 'happy' : 'calm'} /></div>
      <div className="gate">
        <h1>{inside ? <><span><i>You are</i></span> <span><i>in</i></span></> : isNew ? <><span><i>Put on</i></span> <span><i>a mask</i></span></> : <><span><i>Welcome</i></span> <span><i>back</i></span></>}</h1>
        {inside ? <div className="sheet">
          <p>You are signed in as <b>{who.name}</b>. That is the only name anyone here can see.{who.kind === 'guest' && ' You are a guest, so this ghost only lives in this browser.'}</p>
          {who.kind === 'guest' && google && <button className="cut google" type="button" onClick={() => withGoogle('keep')}><G /> Keep this ghost with Google</button>}
          {wrong && <p className="wrong" role="alert">{wrong}</p>}
          <div className="acts"><a className="cut" href="/play">Play a match</a><a className="cut dark" href="/join">See who is waiting</a><a className="plain" href="/characters">Change your ghost</a>{who.owner && <a className="plain" href="/owner">Owner&rsquo;s page</a>}<button className="plain" type="button" onClick={out}>{sure ? 'Sign out and lose this ghost' : 'Sign out'}</button></div>
        </div> : <form className="sheet" onSubmit={e => { e.preventDefault(); if (!isNew) withGoogle('in'); else if (google) withGoogle('up'); else asGuest(); }} noValidate>
          <div className="chips nums two" role="group" aria-label="New or returning"><label><input type="radio" name="new" checked={isNew} onChange={() => { setNew(true); setWrong(''); }} /><span>Sign up</span></label><label><input type="radio" name="new" checked={!isNew} onChange={() => { setNew(false); setWrong(''); }} /><span>Sign in</span></label></div>
          {isNew && <>
            <label className="field"><span>Your ghost name</span><input value={name} onChange={e => setName(e.target.value)} maxLength={LONGEST} autoComplete="off" spellCheck={false} aria-describedby="never" /><button type="button" onClick={() => setName(ghostName())}>New name</button></label>
            <p id="never" className="tip">This is all other people see. Never use your real name.</p>
            <fieldset className="faces"><legend>Your mask: {f.name}</legend>{FIGHTERS.map((x, i) => <label key={x.name} style={{ ['--eye' as string]: x.eye }}><input type="radio" name="mask" checked={mask === i} onChange={() => setLook({ ...look, mask: i, eye: ownLook(i).eye })} aria-label={x.name} /><Mask finish={x.mask} eye={x.eye} mood={mask === i ? 'angry' : 'calm'} /></label>)}</fieldset>
            <p className="tip">You can change your fighter, skin, eyes and background later on the <a href="/characters">Characters page</a>.</p>
            <label className="tick"><input type="checkbox" checked={adult} onChange={e => setAdult(e.target.checked)} /><span>I am 18 or older</span></label>
            <div className="tick"><input id="agree" type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} /><span><label htmlFor="agree">I agree to the</label> <button type="button" onClick={() => { const d = terms.current!; d.showModal(); d.querySelector('h2')!.focus({ preventScroll: true }); d.scrollTop = 0; }}>terms and conditions</button></span></div>
          </>}
          {!isNew && <p>{google ? 'Use the Google account you signed up with. Your ghost name, mask and record come back with you.' : 'Google sign in is not switched on yet. For now, sign up as a guest.'}</p>}
          <div className="ways">{(google || !isNew) && <button className="cut google" type="submit" disabled={!!leaving || !google}><G /> {leaving === 'google' ? 'Opening Google' : 'Continue with Google'}</button>}
            {isNew && <button className={google ? 'plain' : 'cut dark'} type={google ? 'button' : 'submit'} disabled={!!leaving} onClick={google ? asGuest : undefined}>{leaving === 'guest' ? `Welcome, ${n}` : google ? 'Try it as a guest' : 'Enter as a guest'}</button>}</div>
          {wrong ? <p className="wrong" role="alert">{wrong}</p> : isNew && <p className="fine">A guest ghost only lives in this browser.{!google && ' Google opens later.'}</p>}
        </form>}
      </div>
      <dialog ref={terms} className="facing long" aria-label="Terms and conditions" onClick={e => e.target === terms.current && terms.current!.close()}>
        <div className="sheet"><h2 tabIndex={-1}>Terms and conditions</h2><Terms /><div className="acts"><button className="cut" type="button" onClick={() => { setAgree(true); setWrong(''); terms.current!.close(); }}>I agree</button><button className="plain" type="button" onClick={() => terms.current!.close()}>Close</button></div></div>
      </dialog>
    </main>
  );
}
