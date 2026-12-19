'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { gsap, useGSAP, MOVE } from '../lib/motion';
import { DAYS, ENTRY, FEE, GAMES, FIGHTERS, OTHER, PLACES, PRIZE, PROOF_FROM, ROUNDS, SCENE_OF, amount, coins, dayIn, gameName, ruleOf } from '../lib/data';
import { fromCode } from '../lib/look';
import { api, clock, cups, hour, me, next, pick, placesIn, said as told, shown, startsAt, useCups, type Me } from '../lib/me';
import type { MatchView, PlayView, Said, TeamsView } from '../lib/views';
import { Field, GoLive, MyTag, OnAir, Proof, Tag, WhenToPlay } from './Asks';
import Ghost from './Ghost';
import Jar from './Jar';
import Purse from './Purse';
import Scene from './Scene';
import Squad, { people, useSquad } from './Squad';

type How = 'cup' | 'friend' | 'team' | 'practice';
type Step = 'set' | 'wait' | 'play' | 'claim' | 'check' | 'clash' | 'referee' | 'done';
const TITLE: Record<Step, string> = { set: 'Enter a cup', wait: 'Filling up', play: '', claim: 'Who won?', check: 'Checking', clash: 'You disagree', referee: 'Referee', done: '' };
const OVER = { won: 'You won', lost: 'You lost', draw: 'Draw', void: 'No result' };
const SAID: Record<Said, string> = { won: 'I won', lost: 'I lost', draw: 'A draw' }, TEAM_SAID: Record<Said, string> = { won: 'We won', lost: 'We lost', draw: 'A draw' };
const still = () => !matchMedia(MOVE).matches;
const turn = (m: MatchView) => `${m.id}:${m.again}`;

// The play screen. One place from entering a cup to taking the pot, or from calling out a friend or another team for a free match:
// the arena stays, and only what you need next changes. The server decides where you are, this only shows it.
export default function Play() {
  const who = me.use(), router = useRouter(), [title, setTitle] = useState('Play'), { name, fx, alt } = SCENE_OF['/play'];
  useEffect(() => { if (who === null) { next.set('/play'); router.replace('/enter'); } }, [who, router]);
  return (
    <main className="app play arena-ground">
      <div className="back"><Scene name={name} fx={fx} alt={alt} now words={<h1 aria-live="polite"><span><i key={title}>{title}</i></span></h1>} /></div>
      {who && <Table who={who} onTitle={setTitle} />}
    </main>
  );
}

// Asks the server where this player is, every two seconds while the page is in front.
function usePlay(open: string | null) {   // open: a match from the diary, instead of the one that is on
  const [now, setNow] = useState<PlayView | null>(null), [lost, setLost] = useState(''), look = useRef(open); look.current = open;
  const refresh = useCallback(async () => {
    const asked = look.current;
    try { const p = await api<PlayView>(`play${asked ? `?match=${asked}` : ''}`); if (look.current === asked) { setNow(p); setLost(''); } return p; }
    catch (e) { setLost(told(e)); return null; }
  }, []);
  useEffect(() => {
    let off = false, t = 0;
    const go = async () => { if (!document.hidden) await refresh(); if (!off) t = window.setTimeout(go, 2000); };
    const back = () => { if (!document.hidden) refresh(); };
    go(); document.addEventListener('visibilitychange', back);
    return () => { off = true; clearTimeout(t); document.removeEventListener('visibilitychange', back); };
  }, [refresh, open]);
  return { now, lost, refresh, look };
}

function Table({ who, onTitle }: { who: Me; onTitle: (t: string) => void }) {
  const el = useRef<HTMLDivElement>(null), first = useRef(pick.get()).current, open = useCups(), saw = shown.use();
  const [opened, setOpened] = useState<string | null>(null), { now, lost, refresh, look } = usePlay(opened);
  const [game, setGame] = useState(first?.game ?? 0), [day, setDay] = useState(first?.day ?? 0), [how, setHow] = useState<How>(first?.how ?? 'cup'), [at, setAt] = useState(''), [typed, setTyped] = useState<string | null>(null), [own, setOwn] = useState(first?.title ?? ''), friend = how === 'friend', team = how === 'team', tag = typed ?? who.tags[game] ?? '';
  const [face, setFace] = useState(0), [copied, setCopied] = useState(false), [finished, setFinished] = useState(''), [bot, setBot] = useState<'agree' | 'disagree'>('agree');
  const [filling, setFilling] = useState<number | null>(null), [busy, setBusy] = useState(false), [wrong, setWrong] = useState(''), [purse, setPurse] = useState(false);
  const [name, setName] = useState('');
  useEffect(() => { pick.set(null); }, []);
  // somebody who is in a team lands on it, unless they came here for something else
  const landed = useRef(!!first); useEffect(() => { if (now && !landed.current) { landed.current = true; if (now.team) setHow('team'); } }, [now]);

  // ---- where we are ----
  const cup = now?.cup ?? null, m = now?.match ?? null, last = now?.last && now.last.id !== saw?.last && !opened ? now.last : null;
  const again = !last && m && m.again > 0 && m.status === 'ready' && !m.said && saw?.again !== turn(m) ? m : null;
  const end = last ? last.end! : again ? 'draw' : null, D = last ?? again;   // D: the match whose result is on screen
  const step: Step = filling !== null ? 'wait' : D ? 'done' : m ? (m.status === 'waiting' ? 'wait' : m.status === 'disputed' ? (m.recording ? 'referee' : 'clash') : m.said ? 'check' : finished === turn(m) ? 'claim' : 'play') : cup ? 'wait' : 'set';
  const on = D ?? m, duel = on ? on.friend : step === 'set' && (friend || team), drill = on ? on.practice : cup ? cup.practice : step === 'set' && how === 'practice', gi = on?.game ?? cup?.game ?? game, g = { name: gameName(gi, on ? on.title : own || (gi === OTHER ? 'in-game' : null)), rule: ruleOf(gi, !!on?.teams) }, round = on?.round ?? 0, d = cup?.day ?? day;
  const them = step === 'wait' ? null : on?.them ?? null, theirName = them?.name ?? (duel ? (team && !on ? 'The other team' : 'Your friend') : 'The others'), paid = !!last?.final && end !== 'draw', through = !!last && !last.friend && end === 'won' && !last.final;
  const taken = filling ?? cup?.taken ?? placesIn(open, game, day), seated = ['play', 'claim', 'check', 'clash', 'referee', 'done'].includes(step), late = !!m?.playAt && new Date(m.playAt).getTime() > Date.now() + 6e5;
  const { v: squad, setV: setSquad } = useSquad(!!now && step === 'set' && team), mine = step === 'set' && team ? squad?.team ?? null : null, T = on?.teams ?? null, captain = !T || T.captain, says = T ? TEAM_SAID : SAID;
  // who stands behind you, and behind them. Seats nobody has taken yet are empty
  const hand = (l: { look: string; you?: boolean; captain: boolean }[] | undefined, front: 'you' | 'captain') => (l ?? []).filter(p => (front === 'you' ? !p.you : !p.captain)).map(p => p.look as string | null);
  const ours = hand(T?.mine.mates ?? mine?.mates, 'you'), theirs = T ? hand(T.theirs.mates, 'captain') : mine ? Array.from({ length: mine.against - 1 }, () => null) : [];
  const key = `${step}:${D ? turn(D) : m ? turn(m) : ''}`;   // a new match, or a replay, is a new scene

  useEffect(() => { if (now) onTitle(step === 'done' ? (again && !last && again.why === 'referee' ? 'Play again' : OVER[end!]) : step === 'play' ? (duel ? (late ? 'Coming up' : 'Play now') : ROUNDS[round]) : step === 'set' && team ? (now.team ? 'Your team' : 'Make a team') : step === 'set' && duel ? 'Call someone out' : step === 'set' && drill ? 'Practise' : step === 'wait' && (duel || (m && filling === null)) ? 'Waiting' : TITLE[step]); }, [now, step, end, round, duel, team, drill, late, last, again, m, filling, onTitle]);

  // ---- what the buttons do ----
  // everything that changes something goes through here: one at a time, then look again
  const act = async (work: () => Promise<unknown>) => { if (busy) return false; setBusy(true); setWrong(''); try { await work(); await refresh(); return true; } catch (e) { setWrong(told(e)); await refresh(); return false; } finally { setBusy(false); } };
  // the cup has started: the places fill up one by one before the draw is shown
  const started = (p: PlayView | null, from: number) => { if (p?.cup?.status === 'playing') setFilling(from); };
  const enter = () => act(async () => {
    if (how === 'practice') { await api('cups/practice', { game }); started(await refresh(), 1); return; }
    if (team) { setSquad(await api<TeamsView>('teams', { game, title: own, name, tag })); me.refresh(); return; }
    if (friend) {
      const { invite } = await api<{ invite: string }>('friendlies', { game, title: own, tag, at: at ? new Date(at).toISOString() : undefined });
      me.refresh();
      // one for later goes into the diary, so open it there to show the link
      if (at) { const made = (await api<PlayView>('play')).later.find(l => l.invite === invite); if (made) { look.current = made.id; setOpened(made.id); } }
      setAt(''); return;
    }
    await cups.refresh();
    const c = cups.get()?.cups.find(x => x.game === game && x.day === day); if (!c) return;
    await api(`cups/${c.id}/enter`, { tag }); started(await refresh(), c.taken + 1); cups.refresh(); me.refresh();
  });
  const answer = (s: Said) => act(() => api(`matches/${m!.id}/claim`, { said: s, practice: bot }));
  const seen = () => { shown.set({ ...saw, ...(last ? { last: last.id } : { again: turn(again!) }) }); setFinished(''); setBot('agree'); setWrong(''); };
  // cups and practice ghosts are only for the games on the list
  const choose = (h: How, i = on?.game ?? game) => { setHow(h); if (i === OTHER && (h === 'cup' || h === 'practice')) setGame(0); };
  const fresh = (h: How) => { seen(); setGame(on!.game); setOwn(on!.title ?? ''); choose(h); setTyped(null); setOpened(null); };

  // coins fly from a card into the pot, and the pot takes the hit
  const fling = (t: gsap.core.Timeline, when: number) => {
    const q = gsap.utils.selector(el);
    (['.fly.l', '.fly.r'] as const).forEach((s, n) => t.fromTo(q(s), { left: n ? '84%' : '16%', top: '46%', autoAlpha: 1, rotation: 0 }, { keyframes: { left: n ? ['84%', '66%', '51%'] : ['16%', '34%', '49%'], top: ['46%', '2%', '42%'] }, rotation: n ? -400 : 400, duration: 0.5, ease: 'power1.in', immediateRender: false }, when + n * 0.12).set(q(s), { autoAlpha: 0 }));
    return t.to(q('.jar'), { keyframes: { scaleY: [1, 0.9, 1], scaleX: [1, 1.07, 1] }, duration: 0.36, ease: 'none', transformOrigin: '50% 100%' }, when + 0.46).fromTo(q('.pile b'), { scale: 1.4 }, { scale: 1, duration: 0.6, ease: 'elastic.out(1,.45)' }, when + 0.5);
  };

  // picking another cup throws new coins in
  const begun = useRef(true);
  useGSAP(() => {
    if (begun.current) { begun.current = false; return; }
    if (now && step === 'set' && !still()) fling(gsap.timeline(), 0);
  }, { dependencies: [day], scope: el });

  useGSAP(() => {
    if (now && !still()) gsap.from('.tray > *', { y: 34, autoAlpha: 0, duration: 0.55, stagger: 0.06, ease: 'power3.out', delay: step === 'done' ? 0.7 : 0, clearProps: 'transform,opacity,visibility' });
  }, { dependencies: [key, !now], scope: el });

  // while a cup fills up, the faces of the others flicker past
  const waits = step === 'wait', runs = filling !== null;
  useEffect(() => { if (!waits || still()) return; const t = setInterval(() => setFace(n => n + 1), runs ? 140 : 1100); return () => clearInterval(t); }, [waits, runs]);
  useEffect(() => {
    if (filling === null) return;
    const t = setTimeout(() => setFilling(filling < PLACES ? filling + 1 : null), filling < PLACES ? Math.min(420, 3000 / (PLACES - filling + 1)) : 1100);
    return () => clearTimeout(t);
  }, [filling]);

  const inCup = waits && !!cup;
  useGSAP(() => { if (inCup && !still()) fling(gsap.timeline(), 0.2); }, { dependencies: [inCup], scope: el });

  useGSAP(() => {
    const q = gsap.utils.selector(el), rest = still();
    if (step === 'play' && !rest && m?.them) {
      // the other ghost drops into the seat and the arena shakes
      gsap.timeline().fromTo(q('.theirs'), { scale: 1.8, rotation: 16, autoAlpha: 0 }, { scale: 1, rotation: 0, autoAlpha: 1, duration: 0.42, ease: 'power4.in' }, 0.25)
        .fromTo(q('.pair'), { x: 0 }, { keyframes: { x: [0, -10, 9, -6, 4, 0] }, duration: 0.34, ease: 'none' }, 0.66);
    }
    if (step === 'done' && !rest) {
      const t = gsap.timeline(), W = end === 'won' ? '.mine' : '.theirs', L = end === 'won' ? '.theirs' : '.mine', to = end === 'won' ? 16 : 84, when = paid ? 0.75 : 0.15;
      // only the final empties the pot
      if (paid) t.to(q('.jar'), { keyframes: { rotation: [0, -5, 5, -4, 3, 0], scale: [1, 1.08, 1] }, duration: 0.5, ease: 'none', transformOrigin: '50% 100%' }, 0);
      if (paid) q('.burst i').forEach((c, i) => {
        const x = to, up = gsap.utils.random(-70, -10);
        t.fromTo(c, { left: '50%', top: '40%', autoAlpha: 1, scale: 0.8 }, { keyframes: { left: ['50%', `${(50 + x) / 2 + gsap.utils.random(-9, 9)}%`, `${x + gsap.utils.random(-11, 11)}%`], top: ['40%', `${up}%`, `${gsap.utils.random(20, 70)}%`], autoAlpha: [1, 1, 0] }, scale: 1.2, rotation: gsap.utils.random(-300, 300), duration: gsap.utils.random(0.7, 1.05), ease: 'none' }, 0.4 + i * 0.035);
      });
      if (end === 'won' || end === 'lost') t.to(q(W), { scale: 1.1, y: -14, duration: 0.7, ease: 'back.out(1.8)' }, when).to(q(L), { y: 26, rotation: end === 'won' ? 9 : -9, scale: 0.88, duration: 0.8, ease: 'power3.out' }, when);
    }
  }, { dependencies: [key], scope: el, revertOnUpdate: true });

  const link = m?.invite && typeof location !== 'undefined' ? `${location.origin}/join?invite=${m.invite}` : '';
  const beat = end === 'lost', won = end === 'won', even = end === 'draw' || end === 'void', big = !!m && !m.friend && m.round >= PROOF_FROM, broke = !!now && how === 'cup' && now.balance < ENTRY;
  const all = D ? Math.round(D.prize / (1 - FEE)) : 0, wait = !!m?.from && new Date(m.from).getTime() > Date.now(), stop = cup?.practice && <button className="plain" type="button" disabled={busy} onClick={() => act(() => api(`cups/${cup.id}/leave`, {}))}>Stop practising</button>;
  const why = last?.how === 'referee' ? ' The referee checked the recordings.' : last?.how === 'proof' ? (won ? ' They sent no recording, so it went to you.' : ' You sent no recording, so it went to them.') : last?.how === 'coin' ? ' Nobody could prove it after two replays, so the server tossed a coin.' : last?.how === 'late' ? (won ? ' They never answered in time.' : ' You did not answer in time.') : last?.how === 'walkover' ? ' Nobody was left to play in the final.' : '';

  return (
    <div ref={el} className={`table at-${step}`} aria-busy={!now}>
      <div className="pair">
        <div className="posse">{ours.map((l, i) => <Ghost key={i} className={`mate m${i}`} look={l ? fromCode(l) : null} name="" />)}<Ghost className={`mine ${beat ? 'out' : ''}`} look={who.look} name={who.name} sub="You" lit={!beat} mood={won ? 'happy' : beat ? 'lost' : seated ? 'angry' : 'calm'} /></div>
        <div className="middle">
          {T || mine ? <p className="pile"><b>{T ? `${T.mine.mates.length}v${T.theirs.mates.length}` : `${mine!.size}v${mine!.against}`}</b><span>free to play</span></p>
            : duel ? <p className="pile"><b>Free</b><span>no entry, no prize</span></p>
            : drill ? <p className="pile"><b>Practice</b><span>no coins, not counted</span></p>
            : step === 'wait' && !m || filling !== null ? <p className="pile"><b>{amount(taken * ENTRY)}</b><span>coins in the pot so far</span></p>
            : on ? <p className="pile"><b>{amount(on.prize)}</b><span>{!paid ? 'coins for the winner' : won ? 'coins are yours' : `coins go to ${theirName}`}</span></p>
            : <p className="pile"><b>{amount(PRIZE)}</b><span>coins to win in a full cup</span></p>}
          <Jar level={paid ? 0 : duel || (drill && filling === null) ? 12 : (taken / PLACES) * 100} />
        </div>
        <div className="posse">{theirs.map((l, i) => <Ghost key={i} className={`mate m${i}`} look={l ? fromCode(l) : null} name="" />)}<Ghost className={`theirs ${won ? 'out' : ''} ${step === 'wait' ? 'shuffle' : ''}`} fighter={step === 'wait' ? face % FIGHTERS.length : null} look={them && fromCode(them.look)} name={theirName}
          sub={T ? people(T.theirs.mates.length) : mine ? (mine.looking ? 'Looking for them' : people(mine.against)) : them ? (them.practice ? 'Practice ghost' : duel ? 'Joined' : `${them.won} won, ${them.lost} lost`) : duel ? (step === 'wait' ? 'On the way' : 'Empty seat') : drill && filling === null ? 'Practice ghosts' : `${taken} of ${PLACES} in`} lit={(seated && !won) || even} mood={won ? 'lost' : beat ? 'happy' : seated ? 'angry' : 'calm'} /></div>
        <i className="coin fly l" /><i className="coin fly r" />
        <div className="burst" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} className="coin" />)}</div>
      </div>

      <div className="tray">
        {!now ? <div className="sheet row"><p>{lost || 'Finding your seat.'}</p></div> : <>
        {step !== 'play' && <OnAir busy={busy} gifts={m?.gifts} act={act} />}
        {step === 'set' && team && now.team ? (mine ? <Squad v={squad!} setV={setSquad} busy={busy} act={act} wrong={wrong} onLeave={() => { setWrong(''); setHow('cup'); }} /> : <div className="sheet row"><p>Finding your team.</p></div>)
        : step === 'set' && <form className="sheet set" onSubmit={e => { e.preventDefault(); if (broke) act(() => api('wallet/topup', {})); else enter(); }}>
          <fieldset><legend>Game</legend><div className="chips which">{GAMES.map((x, i) => <label key={x.name}><input type="radio" name="game" checked={game === i} onChange={() => { setGame(i); setOwn(''); setTyped(null); }} /><span>{x.name}</span></label>)}<label><input type="radio" name="game" checked={game === OTHER} onChange={() => { setGame(OTHER); setTyped(null); if (!team) setHow('friend'); }} /><span>Other game</span></label></div>
            {game === OTHER && <input className="time" type="text" aria-label="Which game" placeholder="Which game? Like: Chess" value={own} onChange={e => setOwn(e.target.value)} minLength={2} maxLength={30} autoComplete="off" required />}</fieldset>
          <fieldset><legend>Who you play</legend><div className="chips nums"><label><input type="radio" name="who" checked={how === 'cup'} onChange={() => choose('cup')} /><span>A cup</span></label><label><input type="radio" name="who" checked={friend} onChange={() => choose('friend')} /><span>A friend</span></label><label><input type="radio" name="who" checked={team} onChange={() => choose('team')} /><span>{now.team ? 'Your team' : 'A team'}</span></label><label><input type="radio" name="who" checked={how === 'practice'} onChange={() => choose('practice')} /><span>Practice</span></label></div></fieldset>
          {now.alone !== null && <p className="tell">Nobody else joined the {GAMES[now.alone].name} cup in time, so you have your {coins(ENTRY)} back.</p>}
          {team ? <label className="known"><span>Your team&rsquo;s name</span><input className="time" type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Like: Lagos Tigers" minLength={3} maxLength={16} autoComplete="off" required /><small>You are the captain. Next you get a link that brings your people in, and then you find a team to play. 1v1, 2v2, 1v2 or 4v4, any size works.</small></label>
            : friend ? <WhenToPlay at={at} onAt={setAt} />
            : how === 'practice' ? <p className="aside">A whole cup against 19 practice ghosts, starting now. It costs nothing, pays nothing and does not count on the leaderboard. Nobody is behind them, so you say how each match ended.</p>
            : <fieldset><legend>{taken} of {PLACES} places taken</legend><div className="chips nums">{DAYS.map((x, i) => <label key={x}><input type="radio" name="day" checked={day === i} onChange={() => setDay(i)} /><span>{x}</span></label>)}</div></fieldset>}
          {how !== 'practice' && !broke && <Tag game={g.name} team={team} value={tag} onValue={setTyped} />}
          <button className="cut" type="submit" disabled={busy}>{how === 'practice' ? 'Start practising' : team ? 'Make the team' : friend ? 'Make the invite' : broke ? 'Get free coins' : `Enter for ${coins(ENTRY)}`}</button>
          {wrong && <p className="wrong" role="alert">{wrong}</p>}
        </form>}

        {step === 'wait' && <div className="sheet row">
          {m && m.friend ? <div><h2>Send your friend this link</h2><p className="link"><code>{link.replace(/^https?:\/\//, '')}</code></p>{m.playAt && <p>You play {clock(m.playAt)}.</p>}</div>
            : m && filling === null ? <div><h2>You are through</h2><p>The other match is still being played. You meet whoever wins it, so stay close.</p></div>
            : drill ? <div><h2>Here they come</h2><p>{taken < PLACES ? 'Practice ghosts are taking the other 19 places.' : 'All the places are taken. The draw is picking who you meet.'}</p></div>
            : <div><h2>You are in</h2><p>{g.name} cup, {dayIn(d)}. {taken < PLACES ? `${taken} of ${PLACES} places are taken. It starts when it is full, or ${cup ? startsAt(cup) : 'in the evening'} if at least two of you are in. If nobody else comes, you get your coins back.` : 'All the places are taken. The draw is picking who you meet.'}</p>{taken < PLACES && <p className="tell">Be on this page when it starts. We do not send reminders, and you get about 20 minutes for each match.</p>}</div>}
          {filling === null && !(m && !m.friend) && <div className="acts">
            {m ? <><button className="cut" type="button" onClick={() => { navigator.clipboard?.writeText(link).then(() => setCopied(true), () => setCopied(false)); }}>{copied ? 'Copied' : 'Copy the link'}</button>
                <button className="cut dark" type="button" disabled={busy} onClick={() => act(async () => { await api(`friendlies/${m.invite}`, { practice: true }); setOpened(null); })}>Play a practice ghost</button>
                {opened && <button className="plain" type="button" onClick={() => setOpened(null)}>Back to the cups</button>}
                <button className="plain" type="button" disabled={busy} onClick={() => act(async () => { await api(`matches/${m.id}/quit`, {}); setOpened(null); })}>Cancel the match</button></>
              : <><a className="cut" href="/join">See who else is in</a>
                <button className="plain" type="button" disabled={busy} onClick={() => act(async () => { await api(`cups/${cup!.id}/leave`, {}); cups.refresh(); })}>Leave and get {coins(ENTRY)} back</button></>}
          </div>}
          {wrong && <p className="wrong" role="alert">{wrong}</p>}
        </div>}

        {step === 'play' && m && <div className="sheet row">
          <div><h2>{late ? `You play ${clock(m.playAt!)}` : `${g.name}: ${g.rule.charAt(0).toLowerCase() + g.rule.slice(1)}`}</h2>
            {m.them?.practice ? <><p className="tell">{theirName} is a practice ghost, so there is nobody to play. Press We have finished, say how it ended, and see what happens next.</p>
                <p>Against a real player you get their {g.name} name here. You record your screen, starting with a code like <b className="code">{m.code}</b>, and play the match in the game.</p></>
              : <><ol><li>Start recording your screen. Show the code <b className="code">{m.code}</b> first.</li><li>{T ? <>Find each other in {g.name}:<span className="tags">{T.theirs.mates.map(p => <span key={p.name}><b className="code">{p.tag ?? 'No name yet'}</b> {p.name}{p.captain ? ', captain' : ''}</span>)}</span></> : m.tag ? <>Find <b className="code">{m.tag}</b> in {g.name}. Invite them, or look out for their invite.</> : `${theirName} has not given a ${g.name} name yet. It shows here as soon as they do.`}</li><li>{T ? (captain ? 'Play, then come back here. You say how it ended for your team.' : 'Play. Your captain says how it ended.') : 'Play, then come back here and say how it ended.'}</li></ol>
                {m.by && <p className="tell">{wait ? `Your match starts ${/^\d/.test(hour(m.from!)) ? 'at ' : ''}${hour(m.from!)}. ` : ''}Both of you say how it ended before {hour(m.by)}. Whoever does not answer is out.</p>}
                <MyTag game={g.name} value={who.tags[m.game] ?? ''} busy={busy} onSave={v => act(async () => { await api('me/tag', { game: m.game, tag: v }, 'PUT'); await me.refresh(); })} /></>}
            {captain ? <><Field m={m} busy={busy} onAsk={w => act(() => api(`matches/${m.id}/time`, w))} /><GoLive m={m} guest={who.kind === 'guest'} busy={busy} here={now.air} act={act} onLink={l => act(() => api(`matches/${m.id}/stream`, { link: l }))} /></> : <p className="asks"><span>{T!.mine.mates.find(p => p.captain)?.name} is your captain, and can stream this match.</span></p>}</div>
          <div className="acts">{captain && <button className="cut" type="button" onClick={() => { setWrong(''); setFinished(turn(m)); }}>We have finished</button>}
            {cup?.practice && round < ROUNDS.length - 2 && <button className="plain" type="button" disabled={busy} onClick={() => act(() => api(`cups/${cup.id}/skip`, {}))}>Skip to the final</button>}
            {stop}
            {opened && <button className="plain" type="button" onClick={() => setOpened(null)}>Back to the cups</button>}
            {m.friend && captain && <button className="plain" type="button" disabled={busy} onClick={() => act(async () => { await api(`matches/${m.id}/quit`, {}); setOpened(null); })}>Cancel the match</button>}</div>
          {wrong && <p className="wrong" role="alert">{wrong}</p>}
        </div>}

        {step === 'claim' && m && <div className="sheet row">
          <div><h2>How did it end?</h2>
            <p>{T ? `The captain of ${theirName}` : theirName} answers the same question without seeing your answer.{big ? ` This is a ${ROUNDS[round].toLowerCase()}, so you both add the final score screen first.` : m.friend ? ' If your answers are different, the match does not count.' : ''}</p>
            {big && <Proof kind="score" done={m.score} sample={!!m.them?.practice} busy={busy} onSend={(b, q) => act(() => api(`matches/${m.id}/proof?kind=${q}`, b))} onWrong={setWrong} />}
            {m.them?.practice && <div className="chips sample"><span className="tag">This is a practice ghost. It will:</span><label><input type="radio" name="sample" checked={bot === 'agree'} onChange={() => setBot('agree')} /><span>Agree</span></label><label><input type="radio" name="sample" checked={bot === 'disagree'} onChange={() => setBot('disagree')} /><span>Disagree</span></label></div>}</div>
          <div className="acts three">{(Object.keys(SAID) as Said[]).map(k => <button key={k} className={k === 'won' ? 'cut' : 'cut dark'} type="button" disabled={busy || (big && !m.score)} onClick={() => answer(k)}>{says[k]}</button>)}</div>
          {wrong && <p className="wrong" role="alert">{wrong}</p>}
        </div>}

        {step === 'check' && m && <div className="sheet row"><div><h2>{captain ? 'You' : 'Your captain'} said: {says[m.said!].toLowerCase()}</h2><p>Waiting for {theirName}. If you both say the same, {m.friend || (m.practice && m.final) ? 'the result stands' : m.final ? 'the pot is paid out' : 'the winner goes through'} straight away.</p></div></div>}

        {step === 'clash' && m && <div className="sheet row">
          <div><h2>A referee will decide</h2>
            <p>{m.them?.practice ? 'In a real cup you both send your recording, and a referee decides from those. Here you can use a sample.' : 'Your place in the cup waits for this match. You both send your recording, and the referee decides from those.'}</p>
            <ul><li>Only the recordings count. Friends and fans have no vote.</li><li>The referee sees &ldquo;Player 1&rdquo; and &ldquo;Player 2&rdquo; here, not your ghost names.</li><li>The recording must start with your code, <b className="code">{m.code}</b>.</li><li>Whoever lied is out of the cup, and their account can be suspended.</li></ul></div>
          <div className="acts"><Proof kind="recording" done={m.recording} sample={!!m.them?.practice} busy={busy} onSend={(b, q) => act(() => api(`matches/${m.id}/proof?kind=${q}`, b))} onWrong={setWrong} /></div>
          {wrong && <p className="wrong" role="alert">{wrong}</p>}
        </div>}

        {step === 'referee' && m && <div className="sheet row"><div><h2>A referee is looking at both</h2><p>{m.them?.practice ? 'This is a practice match, so it only takes a moment.' : 'If no referee answers in 30 minutes, the one who sent a recording goes through. If you both did, you play again.'}</p></div></div>}

        {step === 'done' && D && <div className="sheet row">
          {D.friend ? <div><h2>{won ? `You beat ${theirName}` : beat ? `${theirName} beat you` : end === 'void' ? 'This one does not count' : 'Nobody won'}</h2><p>{end === 'void' ? (D.how === 'late' ? 'One of you never said how it ended.' : 'Your answers were different.') : 'This one was free, so no coins move.'}</p></div>
            : <div><h2>{paid ? (drill ? `${won ? 'You win' : `${theirName} wins`} the practice cup` : won ? `You get ${coins(D.prize)}` : `${theirName} gets ${coins(D.prize)}`) : through ? `Next: the ${ROUNDS[round + 1].toLowerCase()}` : beat ? 'You are out of the cup' : again?.why === 'referee' ? 'The referee wants a replay' : 'A cup match needs a winner'}</h2>
              <p>{paid ? (drill ? 'There are no coins in this one. Enter a real cup to play people for the pot.' : `The pot was ${coins(all)}, and GhostPot keeps ${FEE * 100}%.`) : through ? (m?.them ? `You are through. The draw has picked ${m.them.name}.` : 'You are through. Your next match starts when the other one is over.') : beat ? `${theirName} goes through to the ${ROUNDS[round + 1].toLowerCase()}.` : again?.why === 'referee' ? 'The recordings did not settle it. Play once more, with a new code.' : 'Play them again as a decider. The winner goes through.'}{why}</p></div>}
          <div className="acts">
            {D.friend ? <button className="cut" type="button" onClick={() => fresh(T ? 'team' : 'friend')}>{T ? 'Back to your team' : 'Call someone out again'}</button>
              : again ? <button className="cut" type="button" onClick={seen}>{again.why === 'referee' ? 'Play it again' : 'Play the decider'}</button>
              : through ? <button className="cut" type="button" onClick={seen}>Play the {ROUNDS[round + 1].toLowerCase()}</button>
              : <><button className="cut" type="button" onClick={() => fresh('cup')}>{drill ? 'Enter a real cup' : 'Enter another cup'}</button>{drill && <button className="cut dark" type="button" onClick={() => fresh('practice')}>Practise again</button>}</>}
            {!again && !through && !drill && !D.friend && <a className="plain" href="/leaderboard" onClick={seen}>See the leaderboard</a>}
          </div>
        </div>}

        {now.later.length > 0 && step !== 'done' && filling === null && <ul className="diary">{now.later.map(l => <li key={l.id}><button type="button" onClick={() => { setFinished(''); setOpened(l.id); }}><b>{gameName(l.game, l.title)}</b> {l.them ? `against ${l.them.name}` : 'with a friend'}{l.playAt ? `, ${clock(l.playAt)}` : ''}{l.asked && !l.asked.mine ? <em>New time</em> : null}</button></li>)}</ul>}
        </>}
        <p className="fine">{now && <button type="button" onClick={() => setPurse(true)}>You have {coins(now.balance)}</button>}{now && '.'} Coins are free, and they are not money.</p>
      </div>
      {purse && <Purse onShut={() => { setPurse(false); refresh(); }} />}
    </div>
  );
}
