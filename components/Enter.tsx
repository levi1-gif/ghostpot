'use client';
import { useEffect, useRef, useState } from 'react';
import { gsap, useGSAP, travel, MOVE } from '../lib/motion';
import { tall } from '../lib/art';
import { FIGHTERS, SCENE_OF, gameName } from '../lib/data';
import { EYES, bodyArt, SKINS, ownLook, toCode, type Look } from '../lib/look';
import { api, draft, me, next, said } from '../lib/me';
import { LONGEST, NAME, ghostName, isGhostName, pageFor, tidy } from '../lib/names';
import type { DoorView, InviteView } from '../lib/views';
import { Mask } from './Eyes';
import Scene from './Scene';
import Terms from './Terms';

type Mode = 'new' | 'back' | 'forgot';
const TITLE: Record<Mode | 'in' | 'code', [string, string]> = { new: ['Put on', 'a mask'], back: ['Welcome', 'back'], forgot: ['New', 'password'], in: ['You are', 'in'], code: ['Save', 'this code'] };

// Create an account, sign in, or try it as a guest. Choosing a mask puts it on the fighter's face.
export default function Enter({ air }: { air: boolean }) {
  const el = useRef<HTMLElement>(null), terms = useRef<HTMLDialogElement>(null), who = me.use(), { name: scene, fx, alt } = SCENE_OF['/enter'];
  const [mode, setMode] = useState<Mode>('new'), [name, setName] = useState(''), [look, setLook] = useState<Look>({ ...ownLook(0), back: 7 }), [adult, setAdult] = useState(false), [agree, setAgree] = useState(false);
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [seen, setSeen] = useState(false), [code, setCode] = useState('');
  const [fresh, setFresh] = useState(''), [copied, setCopied] = useState(false), [wrong, setWrong] = useState(''), [busy, setBusy] = useState<'' | 'go' | 'guest'>(''), [leaving, setLeaving] = useState(false), [sure, setSure] = useState(false), [adding, setAdding] = useState(false), [changing, setChanging] = useState(false), [was, setWas] = useState(''), [changed, setChanged] = useState(false);   // fresh: a recovery code that is shown this one time
  const mask = look.mask, f = FIGHTERS[mask], eye = EYES[look.eye].c, skin = SKINS[look.skin].art, at = fresh ? 'code' : who && !leaving ? 'in' : mode, isNew = at === 'new';
  useEffect(() => { setName(ghostName()); const made = draft.get(); if (made) setLook(made); }, []);
  useEffect(() => { if (who) { setName(who.name); setLook(who.look); } }, [who?.id]);   // eslint-disable-line

  // they came from a friend's invite link or a team's link, so say who sent it before asking them for anything
  const [asked, setAsked] = useState<InviteView | null>(null), [door, setDoor] = useState<DoorView | null>(null);
  useEffect(() => { const to = next.get() ?? '', code = /[?&]invite=([^&]+)/.exec(to)?.[1], team = /[?&]team=([^&]+)/.exec(to)?.[1]; if (team) api<DoorView>(`teams/door/${team}`).then(d => { if (d.open && !d.mine) setDoor(d); }, () => { /* the Join page says what is wrong with it */ }); if (code) api<InviteView>(`friendlies/${code}`).then(i => { if (i.open && !i.mine) setAsked(i); }, () => { /* the Join page says what is wrong with it */ }); }, []);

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
  useGSAP(() => { if (matchMedia(MOVE).matches) gsap.from('.gate .sheet > *', { y: 26, autoAlpha: 0, duration: 0.5, stagger: 0.05, ease: 'power3.out', clearProps: 'transform,opacity,visibility' }); }, { dependencies: [at], scope: el });

  const n = tidy(name), form = () => ({ name: n, look: toCode(look), adult, terms: agree });
  const turn = (m: Mode) => { setMode(m); setWrong(''); setPassword(''); setSeen(false); };
  const ready = (guest: boolean) => {
    const no = !NAME.test(n) ? 'Your ghost name needs 3 to 16 letters or numbers.' : guest && !isGhostName(n) ? 'Guests wear one of our names. Press New name until you find yours, or create an account to write your own.' : !adult ? 'You must be 18 or older to play.' : !agree ? 'Please agree to the terms first.' : '';
    setWrong(no); return !no;
  };
  const on = () => { const to = next.get() ?? '/play'; next.set(null); travel(to); };
  const go = async (what: 'go' | 'guest', work: () => Promise<void>) => { if (busy) return; setBusy(what); setWrong(''); try { await work(); } catch (e) { setWrong(said(e)); } finally { setBusy(''); } };
  // the mask smiles for a moment, then you are through
  const walkIn = async () => { setLeaving(true); await me.refresh(); draft.set(null); setPassword(''); setTimeout(on, matchMedia(MOVE).matches ? 900 : 0); };
  const asGuest = () => { if (ready(true)) go('guest', async () => { await api('auth/guest', form()); await walkIn(); }); };
  const submit = () => {
    if (at === 'new') { if (ready(false)) go('go', async () => { const r = await api<{ recovery: string }>('auth/up', { ...form(), email, password }); setFresh(r.recovery); draft.set(null); setPassword(''); await me.refresh(); }); }
    else if (at === 'back') go('go', async () => { await api('auth/in', { email, password }); await walkIn(); });
    else if (at === 'forgot') go('go', async () => { const r = await api<{ recovery: string }>('auth/forgot', { email, code, password }); setFresh(r.recovery); setPassword(''); setCode(''); await me.refresh(); });
    else if (changing) go('go', async () => { await api('auth/password', { old: was, password }); setPassword(''); setWas(''); setSeen(false); setChanging(false); setChanged(true); });
    else go('go', async () => { const r = await api<{ recovery: string }>('auth/keep', { email, password }); setFresh(r.recovery); setPassword(''); setAdding(false); await me.refresh(); });
  };
  const out = async () => {
    if (who?.kind === 'guest' && !sure) return setSure(true);
    try { await api('auth/out', {}); } catch { /* already out */ }
    setSure(false); setAdding(false); setChanging(false); setChanged(false); setWrong(''); await me.refresh(); setName(ghostName());
  };

  const old = at === 'back', mail = <label className="field text"><span>Email</span><input type="email" name="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete={old ? 'username' : 'email'} inputMode="email" autoCapitalize="none" spellCheck={false} required /></label>;
  const pass = <label className="field text"><span>{old ? 'Password' : at === 'forgot' || changing ? 'New password, 8 or more characters' : 'Password, 8 or more characters'}</span><input type={seen ? 'text' : 'password'} name="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete={old ? 'current-password' : 'new-password'} minLength={old ? undefined : 8} maxLength={200} autoCapitalize="none" spellCheck={false} required /><button type="button" aria-pressed={seen} onClick={() => setSeen(!seen)}>{seen ? 'Hide' : 'Show'}</button></label>;
  const oops = wrong && <p className="wrong" role="alert">{wrong}</p>;

  return (
    <main ref={el} className="app enter city-ground">
      <div className="back"><Scene name={scene} fx={fx} alt={alt} now /></div>
      <div className="figure" aria-hidden="true"><img {...tall(bodyArt(look.body).slice(5, -5))} width={1024} height={1024} alt="" />{skin && <img className="tone" src={`/art/${FIGHTERS[look.body].art}-${skin}.webp`} width={1024} height={1024} alt="" />}<Mask className="on-face" key={mask} finish={f.mask} eye={eye} mood={leaving || fresh ? 'happy' : 'calm'} /></div>
      <div className="gate">
        <h1><span><i>{TITLE[at][0]}</i></span> <span><i>{TITLE[at][1]}</i></span></h1>
        {at === 'code' ? <div className="sheet">
          <p>GhostPot sends no emails, so this recovery code is the only way back in if you forget your password. We show it once. Write it down or save it with your passwords.</p>
          <p className="secret"><code>{fresh}</code></p>
          <div className="acts"><button className="cut dark" type="button" onClick={() => navigator.clipboard?.writeText(fresh).then(() => setCopied(true), () => setCopied(false))}>{copied ? 'Copied' : 'Copy the code'}</button><button className="cut" type="button" onClick={on}>I have saved it</button></div>
        </div> : at === 'in' && who ? <form className="sheet" onSubmit={e => { e.preventDefault(); submit(); }}>
          <p>You are signed in as <b>{who.name}</b>. That is the name other people see.{who.kind === 'guest' && ' You are a guest, so this ghost only lives in this browser.'}</p>
          {who.kind === 'guest' && (adding ? <><div className="twin">{mail}{pass}</div><div className="ways"><button className="cut" type="submit">Keep this ghost</button><button className="plain" type="button" onClick={() => { setAdding(false); setWrong(''); }}>Not now</button></div></>
            : <button className="cut" type="button" onClick={() => setAdding(true)}>Make an account and keep this ghost</button>)}
          {changing && <><p>This signs you out on every other phone and computer.</p><div className="twin"><label className="field text"><span>Your password now</span><input type="password" name="old" value={was} onChange={e => setWas(e.target.value)} autoComplete="current-password" maxLength={200} required /></label>{pass}</div><div className="ways"><button className="cut" type="submit" disabled={!!busy}>Save the new password</button><button className="plain" type="button" onClick={() => { setChanging(false); setWas(''); setPassword(''); setWrong(''); }}>Not now</button></div></>}
          {changed && <p className="right" role="status">Your password is changed, and every other phone and computer is signed out.</p>}
          {oops}
          {!adding && !changing && <div className="acts"><a className={who.kind === 'guest' ? 'cut dark' : 'cut'} href="/play">Play a match</a>{who.kind !== 'guest' && <a className="cut dark" href="/join">See who is waiting</a>}<a className="plain" href={pageFor(who.name)}>Your player page</a><a className="plain" href="/characters">Change your ghost</a>{who.kind !== 'guest' && <button className="plain" type="button" onClick={() => { setChanged(false); setChanging(true); }}>Change your password</button>}{who.owner && <a className="plain" href="/owner">Owner&rsquo;s page</a>}<button className="plain" type="button" onClick={out}>{sure ? 'Sign out and lose this ghost' : 'Sign out'}</button></div>}
        </form> : <form className="sheet" onSubmit={e => { e.preventDefault(); submit(); }}>
          <div className="chips nums two" role="group" aria-label="New or returning"><label><input type="radio" name="new" checked={isNew} onChange={() => turn('new')} /><span>Create account</span></label><label><input type="radio" name="new" checked={!isNew} onChange={() => turn('back')} /><span>Sign in</span></label></div>
          {door && <p className="tell"><b>{door.team}</b> {door.kind === 'join' ? `wants you in their ${gameName(door.game, door.title)} team` : `wants to play your team at ${gameName(door.game, door.title)}`}. {isNew ? 'Put on a mask and you go straight there. It is free.' : 'Sign in and you go straight there.'}</p>}
          {asked && <p className="tell"><b>{asked.from.name}</b> wants to play you at {gameName(asked.game, asked.title)}. {isNew ? 'Put on a mask and you go straight to the match. It is free.' : 'Sign in and you go straight to the match.'}</p>}
          {isNew && <>
            <label className="field"><span>Your ghost name</span><input value={name} onChange={e => setName(e.target.value)} maxLength={LONGEST} autoComplete="off" spellCheck={false} aria-describedby="never" /><button type="button" onClick={() => setName(ghostName())}>New name</button></label>
            <p id="never" className="tip">This is the name other people see. Never use your real one.</p>
            <fieldset className="faces"><legend>Your mask: {f.name}</legend>{FIGHTERS.map((x, i) => <label key={x.name} style={{ ['--eye' as string]: x.eye }}><input type="radio" name="mask" checked={mask === i} onChange={() => setLook({ ...look, mask: i, eye: ownLook(i).eye })} aria-label={x.name} /><Mask finish={x.mask} eye={x.eye} mood={mask === i ? 'angry' : 'calm'} /></label>)}</fieldset>
          </>}
          {mode === 'forgot' && <p>Type your email, the recovery code you saved, and a new password. This signs you out everywhere else.</p>}
          <div className="twin">{mail}{mode === 'forgot' && <label className="field text"><span>Recovery code</span><input value={code} onChange={e => setCode(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="XXXX-XXXX-XXXX-XXXX" required /></label>}{pass}</div>
          {isNew && <>
            <p className="tip">Players never see your email, and we never send you anything.</p>
            <div className="ticks"><label className="tick"><input type="checkbox" checked={adult} onChange={e => setAdult(e.target.checked)} /><span>I am 18 or older</span></label>
            <div className="tick"><input id="agree" type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} /><span><label htmlFor="agree">I agree to the</label> <button type="button" onClick={() => { const d = terms.current!; d.showModal(); d.querySelector('h2')!.focus({ preventScroll: true }); d.scrollTop = 0; }}>terms and conditions</button></span></div></div>
          </>}
          <div className="ways"><button className="cut" type="submit" disabled={!!busy || leaving}>{leaving ? 'Welcome' : isNew ? (busy === 'go' ? 'Making your account' : 'Create account') : mode === 'forgot' ? 'Save the new password' : busy === 'go' ? 'Signing in' : 'Sign in'}</button>
            {isNew ? <button className="plain" type="button" disabled={!!busy || leaving} onClick={asGuest}>Try it as a guest</button> : <button className="plain" type="button" onClick={() => turn(mode === 'forgot' ? 'back' : 'forgot')}>{mode === 'forgot' ? 'Back to sign in' : 'I forgot my password'}</button>}</div>
          {oops || (isNew && <p className="fine">A guest needs no email or password, but the ghost only lives in this browser.</p>)}
          {mode === 'forgot' && <p className="fine">Without the code we cannot open the account again.</p>}
        </form>}
      </div>
      <dialog ref={terms} className="facing long" aria-label="Terms and conditions" onClick={e => e.target === terms.current && terms.current!.close()}>
        <div className="sheet"><h2 tabIndex={-1}>Terms and conditions</h2><Terms air={air} /><div className="acts"><button className="cut" type="button" onClick={() => { setAgree(true); setWrong(''); terms.current!.close(); }}>I agree</button><button className="plain" type="button" onClick={() => terms.current!.close()}>Close</button></div></div>
      </dialog>
    </main>
  );
}
