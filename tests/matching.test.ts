// Who is drawn against who, and everything that must never go wrong with it: saying "I'm here", empty places, people who vanish, draws, devices, banned players and broken cups.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { FIELDS, GAMES, OTHER, PLACES, PRIZE, PROOF_FROM } from '../lib/data.ts';
import { DAY, HOUR, MINUTE, SECOND, jump, now } from '../server/clock.ts';
import { FINAL, HERE_IN, clearPractice, enter, leave, practise, refresh, sayHere, type Match } from '../server/cups.ts';
import { db, shut, type Db } from '../server/db.ts';
import { changeEvent, dropFromCups, enterCup, makeEvent, setPrizes } from '../server/events.ts';
import { limit } from '../server/limit.ts';
import { challenge, claim, prove, quit, rule, setTime } from '../server/matches.ts';
import { balance, move, player as purse } from '../server/money.ts';
import { closeAccount, guest, retag, signIn, signUp, tagsOf, usedIn, whoIs, type Who } from '../server/players.ts';
import { codeAt, secondStep } from '../server/two.ts';
import { goIn, look, makeTeam, pickRival, teamsNow } from '../server/teams.ts';
import { ticketsOf } from '../server/tickets.ts';
import { cupPage, cupsNow, ownerRoom, playOf, ranks } from '../server/views.ts';

let d: Db, boss: Who, made = 0;
const LOOK = '0-1-0-0-0-7', PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]);
const token = async () => { const n = ++made; return (await signUp(d.tx, { name: `Draw ${n}`, look: LOOK, adult: true, terms: true, email: `draw${n}@example.com`, password: 'a long enough one' })).token; };
// the same as an account, without waiting for a password to be scrambled every time
const person = async () => { const id = await d.tx(q => guest(q, { name: '', look: LOOK, adult: true, terms: true })), t = await signIn(d.q, id); await d.q("update players set kind = 'account' where id = $1", [id]); return (await whoIs(d.q, t))!; };
const many = async (n: number) => { const l: Who[] = []; for (let i = 0; i < n; i++) l.push(await person()); return l; };
const no = (code: string) => (e: unknown) => (e as { code?: string }).code === code || assert.fail(`wanted ${code}, got ${(e as Error).message}`);
const money = (w: Who) => balance(d.q, purse(w.id));
const form = (f: object = {}) => ({ name: 'Draw Night', game: 0, size: 1, places: 32, least: 2, prize: 5000, at: new Date(now().getTime() + 2 * HOUR).toISOString(), about: '', ...f });
const make = async (f: object = {}) => (await d.tx(q => makeEvent(q, boss, form(f)))).id;
const go = (id: string, w: Who, saw?: number) => d.tx(q => enterCup(q, id, w, 'Danfo10', saw));
const evening = async (game: number, day: number) => (await cupsNow(d, null)).cups.find(c => c.game === game && c.day === day && c.status === 'open')!.id;
const state = async (id: string) => (await d.q<{ status: string; winner: string | null; starts_at: Date }>('select status, winner, starts_at from cups where id = $1', [id]))[0];
const until = async (id: string, before: number) => jump((await state(id)).starts_at.getTime() - now().getTime() - before);
const here = (id: string, w: Who) => d.tx(q => sayHere(q, id, w.id));
// those people say they are here, and the cup starts
const begin = async (id: string, who: Who[]) => { await until(id, 10 * MINUTE); for (const w of who) await here(id, w); jump(10 * MINUTE + SECOND); await d.tx(q => refresh(q, id)); };
const allOf = (id: string) => d.q<Match>('select * from matches where cup_id = $1 order by round, slot', [id]);
const say = async (m: Match, who: string, s: string) => { if (m.round >= PROOF_FROM) await d.tx(q => prove(q, m.id, who, 'score', { picture: PNG })); await d.tx(q => claim(q, m.id, who, s)); };
const up = (id: string) => d.tx(q => refresh(q, id));
// Plays a cup to its end. comes: who is still there. Everybody else never answers
async function play(id: string, comes: (p: string) => boolean = () => true) {
  for (let i = 0; i < 60 && (await state(id)).status === 'playing'; i++) {
    let said = 0;
    for (const m of (await allOf(id)).filter(m => m.status === 'ready' && !m.said_a && !m.said_b)) { const a = Math.random() < 0.5, x = comes(m.a!), y = comes(m.b!); if (x) await say(m, m.a!, a || !y ? 'won' : 'lost'); if (y) await say(m, m.b!, a && x ? 'lost' : 'won'); said += +x + +y; }
    if (!said) jump(24 * MINUTE);   // everybody who came has answered, so only time can move it on
    await up(id);
  }
}
// What must be true of any cup that is over
async function sound(id: string, who: Who[], label: string) {
  const all = await allOf(id), c = await state(id), real = new Set(who.map(w => w.id));
  assert.ok(all.every(m => m.status === 'decided' || m.status === 'void'), `${label}: nothing is left hanging`);
  for (const r of [0, 1, 2, 3, 4]) { const seen = all.filter(m => m.round === r).flatMap(m => [m.a, m.b]).filter(Boolean); assert.equal(new Set(seen).size, seen.length, `${label}: nobody twice in a round`); }
  for (const w of who) { const mine = all.filter(m => m.a === w.id || m.b === w.id); assert.ok(mine.length, `${label}: everybody is drawn`); assert.ok(mine.filter(m => m.winner !== w.id).length === (c.winner === w.id ? 0 : 1), `${label}: out once, or never`); }
  if (c.status === 'won') assert.ok(real.has(c.winner!), `${label}: a person won it`); else assert.equal(c.winner, null);
  return all;
}

before(async () => { process.env.PGLITE_DIR = 'memory'; d = await db(); boss = await person(); await d.q('update players set owner = true where id = $1', [boss.id]); });
after(shut);

test('saying "I am here": only in the last fifteen minutes, only for your own place, and whoever comes then is here already', async () => {
  const id = await make(), [a, b, c, stranger] = await many(4); await go(id, a); await go(id, b);
  await assert.rejects(here(id, a), no('early')); let p = (await playOf(d, a)).cup!; assert.equal(p.here, false); assert.equal(new Date(p.hereFrom).getTime(), new Date(p.startsAt).getTime() - HERE_IN);
  await until(id, HERE_IN + SECOND); await assert.rejects(here(id, a), no('early')); jump(2 * SECOND); await here(id, a); await here(id, a); p = (await playOf(d, a)).cup!; assert.equal(p.here, true); assert.equal((await playOf(d, b)).cup!.here, false);
  await assert.rejects(here(id, stranger), no('gone')); await go(id, c); assert.equal((await playOf(d, c)).cup!.here, true, 'they came in the last minutes');
  jump(HERE_IN); await assert.rejects(here(id, b), no('started'), 'too late is too late, even before anybody has looked'); await assert.rejects(go(id, stranger), no('started'));
  const mine = await d.tx(async q => { await practise(q, 0, stranger.id); return (await q<{ id: string }>("select c.id from cups c join seats s on s.cup_id = c.id where s.player_id = $1", [stranger.id]))[0].id; }); await assert.rejects(here(mine, stranger), no('gone'), 'a practice cup never asks');
});

test('whoever never says it is left out of the draw, is told, and gets back what they paid', async () => {
  const id = await make({ name: 'Paid Night', fee: 1000 }), all = await many(5), [away, late] = all; for (const w of all) { await d.tx(q => move(q, `give:${w.id}`, 'prize', null, [['mint', -1000], [purse(w.id), 1000]])); await go(id, w, 1000); }
  await begin(id, all.slice(2)); assert.equal((await state(id)).status, 'playing'); const drawn = (await allOf(id)).flatMap(m => [m.a, m.b]);
  for (const w of [away, late]) { assert.ok(!drawn.includes(w.id)); const p = await playOf(d, w); assert.equal(p.cup, null); assert.equal(p.missed, 'Paid Night'); assert.equal(p.off, null); assert.equal(await money(w), 1000); assert.deepEqual(await ticketsOf(d.q, w.id), []); }
  assert.ok(all.slice(2).every(w => drawn.includes(w.id))); const other = await make(); await go(other, away); assert.equal((await playOf(d, away)).missed, null, 'free to enter something else');
  // too few of them came: it is called off, and nobody loses anything
  const few = await make({ name: 'Few Night', least: 3, fee: 1000 }), more = await many(4); for (const w of more) { await d.tx(q => move(q, `give:${w.id}`, 'prize', null, [['mint', -1000], [purse(w.id), 1000]])); await go(few, w, 1000); }
  await begin(few, more.slice(0, 2)); assert.equal((await state(few)).status, 'off'); for (const w of more) { assert.equal(await money(w), 1000); assert.equal((await playOf(d, w)).off, 'Few Night'); }
});

test('an evening cup never starts before its time, however full it is, and moves on when only one person is there', async () => {
  const id = await evening(0, 2), all = await many(PLACES); for (const w of all) await go(id, w); assert.equal((await state(id)).status, 'open'); assert.equal((await allOf(id)).length, 0);
  await assert.rejects(go(id, await person()), no('full')); await begin(id, all.slice(0, 1)); const c = await state(id); assert.equal(c.status, 'open'); assert.ok(c.starts_at > now()); assert.equal((await playOf(d, all[0])).alone, 0); assert.equal((await playOf(d, all[1])).missed, 'The eFootball cup');
  assert.equal((await d.q('select 1 from seats where cup_id = $1', [id])).length, 0);
  for (const w of all.slice(0, 2)) await go(id, w); await begin(id, all.slice(0, 2)); assert.equal((await state(id)).status, 'playing');
});

test('moving an event asks everybody again if they are here', async () => {
  const id = await make(), [a, b] = await many(2); await go(id, a); await go(id, b); await until(id, 5 * MINUTE); await here(id, a); await d.tx(q => changeEvent(q, id, form({ at: new Date(now().getTime() + 3 * HOUR).toISOString() })));
  assert.equal((await playOf(d, a)).cup!.here, false); await begin(id, [a, b]); assert.equal((await state(id)).status, 'playing');
});

test('every size of evening cup: nobody gets more than one free pass, and everybody meets the same number of rounds', async () => {
  for (const n of [2, 3, 5, 9, 13, 17, 20]) {
    const id = await evening(1, 1), all = await many(n); for (const w of all) await go(id, w); await begin(id, all); const field = FIELDS.find(f => f >= n)!, first = FINAL + 1 - Math.log2(field);
    let ms = await allOf(id); assert.equal(ms.length, field - 1); assert.ok(ms.filter(m => m.how === 'walkover').every(m => m.round === first)); assert.equal(ms.filter(m => m.how === 'walkover').length, field - n);
    await play(id); ms = await sound(id, all, `${n} people`); for (const w of all) assert.ok(ms.filter(m => m.how === 'walkover' && m.winner === w.id).length <= 1); assert.equal((await state(id)).status, 'won');
  }
});

test('people who vanish: two who never come are both out, nobody goes through by luck, and whoever is there never gets stuck', async () => {
  for (let i = 0; i < 12; i++) {
    const all = await many(8), there = new Set(all.slice(0, i % 6).map(w => w.id)), id = await make({ name: `Vanish ${i}`, places: 8 }); for (const w of all) await go(id, w); await begin(id, all); await play(id, p => there.has(p));
    const ms = await sound(id, all, `${there.size} of 8 stay`), c = await state(id);
    assert.ok(ms.every(m => !m.winner || there.has(m.winner)), 'nobody who never came ever goes through'); assert.equal(c.status, there.size ? 'won' : 'off'); if (there.size) assert.ok(there.has(c.winner!));
    if (there.size) assert.equal(await money(all.find(w => w.id === c.winner)!), 5000); else for (const w of all) assert.equal(await money(w), 0, 'and no prize without a winner');
    const one = all.find(w => !there.has(w.id))!, p = await playOf(d, one); assert.equal(p.cup, null, 'free to enter something else'); assert.equal(p.off, null);
  }
  const [{ off }] = await d.q<{ off: number }>('select coalesce(sum(amount), 0)::int as off from lines'); assert.equal(off, 0);
});

test('the page of a cup says it plainly when nobody went through', async () => {
  const id = await make({ name: 'Empty Half', places: 4 }), all = await many(4); for (const w of all) await go(id, w); await begin(id, all); const [m, n] = (await allOf(id)).filter(x => x.status === 'ready');
  await say(m, m.a!, 'won'); await say(m, m.b!, 'lost'); assert.equal((await playOf(d, all.find(w => w.id === m.a)!)).match!.status, 'waiting'); jump(24 * MINUTE); const v = await cupPage(d, id, null);
  assert.equal(v.matches.find(x => x.id === n.id)!.state, 'none'); const last = v.matches.at(-1)!; assert.equal(last.walk, true); assert.ok(last.won); assert.equal(last.b, null); assert.equal(v.cup.status, 'won');
  const p = await playOf(d, all.find(w => w.id === n.a)!); assert.equal(p.last!.end, 'void'); assert.equal(p.last!.how, 'late'); assert.equal((await playOf(d, all.find(w => w.id === m.a)!)).last!.final, true);
});

test('a real prize: the Final waits for the owner when nobody answers, and earlier matches do not hold the cup up', async () => {
  await d.tx(q => setPrizes(q, { real: true })); const id = await make({ name: 'Pad Night', places: 4, kind: 'gadget', gift: 'A PS5 pad', prize: 0 }), all = await many(4); for (const w of all) await go(id, w); await begin(id, all);
  const [m, n] = (await allOf(id)).filter(x => x.status === 'ready'); for (const x of [m, n]) { await say(x, x.a!, 'won'); await say(x, x.b!, 'lost'); } jump(3 * DAY); await up(id); const [f] = (await allOf(id)).slice(-1); assert.equal(f.status, 'disputed'); await d.tx(q => rule(q, f.id, boss.id, 'a')); assert.equal((await state(id)).winner, m.a);
  await d.tx(q => setPrizes(q, { real: false }));
});

test('still level after two replays: both are out, and two friends cannot hold a cup up for ever', async () => {
  const id = await make({ name: 'Level Night', places: 4 }), all = await many(3); for (const w of all) await go(id, w); await begin(id, all); const m = (await allOf(id)).find(x => x.status === 'ready')!, codes = new Set([m.code]);
  for (let i = 0; i < 3; i++) { const [x] = await d.q<Match>('select * from matches where id = $1', [m.id]); assert.equal(x.status, 'ready'); assert.equal(x.again, i); codes.add(x.code); await say(x, x.a!, 'draw'); await say(x, x.b!, 'draw'); }
  const [x] = await d.q<Match>('select * from matches where id = $1', [m.id]); assert.equal(x.status, 'void'); assert.equal(x.how, 'level'); assert.equal(codes.size, 3); const third = all.find(w => w.id !== m.a && w.id !== m.b)!; assert.equal((await state(id)).winner, third.id);
});

test('two players cannot keep moving their match: it is played within a day of the draw', async () => {
  const id = await make({ name: 'Slow Night', places: 4 }), all = await many(2); for (const w of all) await go(id, w); await begin(id, all); const m = (await allOf(id)).at(-1)!, a = all.find(w => w.id === m.a)!, b = all.find(w => w.id === m.b)!, at = (h: number) => new Date(now().getTime() + h * HOUR).toISOString(), time = (w: Who, f: object) => d.tx(q => setTime(q, m.id, w.id, f));
  await time(a, { at: at(23) }); await time(b, { agree: true }); jump(22 * HOUR); await assert.rejects(time(a, { at: at(3) }), no('time')); await time(a, { at: at(1.5) }); jump(0.9 * HOUR); await time(b, { agree: true }); jump(2 * HOUR); await up(id); assert.notEqual((await state(id)).status, 'playing');
});

test('phone and console players are never drawn together', async () => {
  const cups = (await cupsNow(d, null)).cups; for (const c of cups) assert.equal(c.device, GAMES[c.game].on); assert.ok(GAMES.every(g => g.on === 1 || g.on === 2));
  const [a, b] = await many(2), phone = await make({ name: 'Phone Night', device: 1 }), console_ = await make({ name: 'Console Night', device: 2 }), any = await make({ name: 'Any Night', device: 0 }); await go(phone, a); assert.deepEqual([(await tagsOf(d.q, a.id)).tags[0], (await tagsOf(d.q, a.id)).tagOn[0]], ['Danfo10', 1]);
  await d.tx(q => retag(q, a.id, 0, 'Danfo11')); assert.equal((await tagsOf(d.q, a.id)).tagOn[0], 1, 'a new name for the same phone'); await d.tx(q => leave(q, phone, a.id));
  await assert.rejects(d.tx(q => enterCup(q, console_, a, undefined)), no('tag'), 'the name they use on a phone is no good there'); await d.tx(q => enterCup(q, phone, a, undefined)); await d.tx(q => leave(q, phone, a.id)); await d.tx(q => enterCup(q, any, a, undefined)); await d.tx(q => leave(q, any, a.id)); await go(console_, a); assert.equal((await tagsOf(d.q, a.id)).tagOn[0], 2);
  for (const device of [3, -1, 1.5, 'phone', null, '']) await assert.rejects(make({ device }), no('device')); await go(phone, b); await assert.rejects(d.tx(q => changeEvent(q, phone, form({ device: 2 }))), no('taken')); assert.equal((await cupsNow(d, null)).events.find(e => e.id === phone)!.device, 1);
  assert.equal((await cupsNow(d, null)).events.find(e => e.id === console_)!.device, 2); assert.equal((await d.q('select device from cups where id = $1', [await make({ name: 'Left Out', game: 1 })]))[0].device, 2, 'left out: what the game is usually played on'); assert.equal((await d.q('select device from cups where id = $1', [await make({ name: 'Other One', game: OTHER, title: 'Chess' })]))[0].device, 0);
});

test('teams meet teams on the same kind of device, and enter events for theirs', async () => {
  const team = async (name: string, device?: unknown, game = 0) => { const [w] = await many(1); await d.tx(q => makeTeam(q, w, { game, name, tag: 'Keke7', device })); return w; }, on = async (w: Who) => (await playOf(d, w)).match;
  const p1 = await team('Phone One', 1), c1 = await team('Console One', 2), p2 = await team('Phone Two', 1), cod = await team('Cod One', undefined, 3); for (const device of [3, 'x', null + 'x']) await assert.rejects(team('Bad One', device), no('device'));
  assert.equal((await teamsNow(d.q, cod)).team!.device, 1, 'COD Mobile is only on phones'); await d.tx(q => look(q, p1.id, true)); await d.tx(q => look(q, c1.id, true)); assert.equal(await on(p1), null); assert.equal(await on(c1), null); assert.deepEqual((await teamsNow(d.q, p2)).rivals.map(r => r.name), ['Phone One']);
  const [{ id }] = await d.q<{ id: string }>("select id from teams where name = 'Phone One'"); await assert.rejects(d.tx(q => pickRival(q, c1.id, id)), no('device')); const dare = (await teamsNow(d.q, p1)).team!.dare!; await assert.rejects(d.tx(q => goIn(q, dare, c1, undefined)), no('device'));
  await d.tx(q => look(q, p2.id, true)); const m = (await on(p1))!; assert.equal(m.them!.name, 'Phone Two'); await d.tx(q => quit(q, m.id, p1.id));
  const duo = async (name: string, device?: number) => { const w = await team(name, device), [mate] = await many(1); await d.tx(q => goIn(q, '', mate, 'x x')).catch(() => {}); const code = (await teamsNow(d.q, w)).team!.join; await d.tx(q => goIn(q, code, mate, 'Mate1')); return [w, mate]; }, ev = await make({ name: 'Duo Night', size: 2, device: 1 }), [x] = await duo('Duo Console', 2), [y, mate] = await duo('Duo Phone', 1), [z] = await duo('Duo Old');
  assert.equal((await tagsOf(d.q, mate.id)).tagOn[0], 1); await assert.rejects(go(ev, x), no('device')); await go(ev, y); await go(ev, z); assert.equal((await teamsNow(d.q, z)).team!.device, 1, 'a team from before we asked takes the one it enters for');
  await until(ev, 5 * MINUTE); await assert.rejects(here(ev, mate), no('gone'), 'the captain says it for the team'); assert.equal((await playOf(d, mate)).cup!.here, false); await here(ev, y); assert.equal((await playOf(d, mate)).cup!.here, true); jump(6 * MINUTE); await up(ev); assert.equal((await state(ev)).status, 'off'); assert.equal((await playOf(d, mate)).off, 'Duo Night');
});

test('one person with two accounts in one browser cannot be in the same cup twice', async () => {
  const [ta, tb, tc] = [await token(), await token(), await token()], [a, b, c] = await Promise.all([ta, tb, tc].map(async t => (await whoIs(d.q, t))!)); await usedIn(d.q, 'm'.repeat(22), ta); await usedIn(d.q, 'm'.repeat(22), tb); await usedIn(d.q, 'n'.repeat(22), tc);
  const id = await make(), other = await make(); await go(id, a); await assert.rejects(go(id, b), no('twin')); await go(id, c); await go(other, b); await d.tx(q => leave(q, id, a.id)); await d.tx(q => leave(q, other, b.id)); await go(id, b);
  const e = await evening(2, 2); await go(e, a); await d.tx(q => leave(q, id, b.id)); await assert.rejects(d.tx(q => enter(q, e, b.id, 'x x')), no('twin'), 'evening cups too');
});

test('a banned player is out at once, and nobody waits for them', async () => {
  const id = await make({ name: 'Ban Night', places: 4 }), all = await many(4); for (const w of all) await go(id, w); await begin(id, all); const [m, n] = (await allOf(id)).filter(x => x.status === 'ready'), ban = async (p: string) => d.tx(async q => { await closeAccount(q, boss, p, true); await dropFromCups(q, p); });
  await say(m, m.b!, 'lost'); await ban(m.b!); await up(id); const [x] = await d.q<Match>('select * from matches where id = $1', [m.id]); assert.equal(x.winner, m.a); assert.equal(x.how, 'banned'); assert.equal((await ranks(d.q, 0, { ...boss, id: m.a! })).me, null, 'a win nobody played for is not on the leaderboard');
  await say(n, n.a!, 'won'); await say(n, n.b!, 'lost'); await ban(m.a!); await up(id); assert.equal((await state(id)).winner, n.a);
  // banned after they said they are here, but before the start
  const next = await make({ name: 'Ban Two', places: 4 }), two = await many(3); for (const w of two) await go(next, w); await until(next, 5 * MINUTE); for (const w of two) await here(next, w); await ban(two[0].id); jump(6 * MINUTE); await up(next); assert.ok(!(await allOf(next)).some(q => q.a === two[0].id || q.b === two[0].id));
});

test('one broken cup never stops the lists, the other cups or anybody else', async () => {
  const bad = await make({ name: 'Broken', places: 4 }), good = await make({ name: 'Healthy', places: 4 }), crowd = await many(33), [a, b] = await many(2); await go(good, a); await go(good, b);
  await d.q('insert into seats (cup_id, player_id, at, here_at) select $1, x, $2, $2 from unnest($3::uuid[]) x', [bad, now(), crowd.map(w => w.id)]); await until(good, 5 * MINUTE); await here(good, a); await here(good, b); jump(8 * MINUTE);
  const say_ = console.error; let told = 0; console.error = () => { told++; };
  try {
    for (let i = 0; i < 3; i++) { const v = await cupsNow(d, null); assert.equal(v.cups.length, 15); assert.equal(v.events.find(e => e.id === good)!.status, 'playing'); jump(20 * SECOND); }
    assert.ok(told >= 1, 'and it is written down'); assert.ok((await playOf(d, a)).match, 'the healthy one is being played'); assert.equal((await playOf(d, crowd[0])).cup!.id, bad, 'even people in the broken one still see their screen'); await cupPage(d, bad, null);
    const room = await ownerRoom(d.q); assert.equal(room.events.find(e => e.id === bad)!.stuck, true, 'the owner is told'); assert.equal(room.events.find(e => e.id === good)!.stuck, false);
  } finally { console.error = say_; }
});

test('small doors that must stay shut: a cup match cannot be walked out of, and practice pictures are not kept', async () => {
  const id = await make({ places: 4 }), all = await many(2); for (const w of all) await go(id, w); await begin(id, all); const m = (await allOf(id)).at(-1)!; await assert.rejects(d.tx(q => quit(q, m.id, m.a!)), no('gone'));
  const [w, friend] = await many(2); await d.tx(q => practise(q, 0, w.id)); const mine = (await playOf(d, w)).match!; await d.tx(q => prove(q, mine.id, w.id, 'score', { picture: PNG })); assert.equal((await d.q('select body from proofs where match_id = $1', [mine.id]))[0].body, null); assert.equal((await playOf(d, w)).match!.score, true, 'it still counts as sent');
  await d.tx(q => challenge(q, friend.id, 0, undefined, 'x x')); assert.equal(PRIZE > 0, true);
});

test('a banned player cannot walk back in with a new account from the same browser, and one person is not a team', async () => {
  const pair = async (mark: string) => { const [ta, tb] = [await token(), await token()]; for (const t of [ta, tb]) await usedIn(d.q, mark.repeat(22), t); return Promise.all([ta, tb].map(async t => (await whoIs(d.q, t))!)); };
  const [cheat, again] = await pair('x'), id = await make({ name: 'Clean Night' }); await d.tx(q => closeAccount(q, boss, cheat.id, true)); await assert.rejects(go(id, again), no('shut')); await d.tx(q => closeAccount(q, boss, cheat.id, false)); await go(id, again);
  const [slow, other] = await pair('y'); await d.tx(q => closeAccount(q, boss, slow.id, true, 3)); await assert.rejects(go(id, other), no('shut')); jump(3 * DAY + MINUTE); const later = await make({ name: 'Later Night' }); await go(later, other);
  const [one, two] = await pair('z'), duo = await make({ name: 'Two Night', size: 2 }); await d.tx(q => makeTeam(q, one, { game: 0, name: 'Just Me', tag: 'Me1', device: 1 })); const code = (await teamsNow(d.q, one)).team!.join; await d.tx(q => goIn(q, code, two, 'Me2')); await assert.rejects(go(duo, one), no('twin'));
});

test('nothing fills the database for ever: old practice cups go, and so does nothing else', async () => {
  const [w, friend] = await many(2), n = async (t: string) => (await d.q<{ n: number }>(`select count(*)::int as n from ${t}`))[0].n; await d.tx(q => practise(q, 0, w.id)); const m = (await playOf(d, w)).match!; await d.tx(q => prove(q, m.id, w.id, 'score', { picture: PNG }));
  jump(DAY); await d.tx(clearPractice); assert.ok((await playOf(d, w)).match, 'still there the next day'); const real = (await d.q<{ n: number }>('select count(*)::int as n from cups where not practice'))[0].n;
  // rows from features that are gone, and one of the very first cups, which had test coins in it
  await d.q("insert into chat (match_id, player_id, text, at) values ($1, $2, 'hello', $3)", [m.id, w.id, now()]); const [first] = await d.q<{ id: string }>("insert into cups (game, day, practice, status, starts_at, created_at) values (0, 0, true, 'off', $1, $1) returning id", [new Date(now().getTime() - 9 * DAY)]); await d.q("insert into transfers (key, what, cup_id, at) values ('old', 'test', $1, $2)", [first.id, now()]);
  jump(DAY + HOUR); while (await d.tx(clearPractice)); assert.deepEqual((await d.q<{ id: string }>('select id from cups where practice')).map(c => c.id), [first.id], 'only the one with coins stays, and it does not stop the others'); assert.equal((await d.q<{ n: number }>('select count(*)::int as n from cups where not practice'))[0].n, real); assert.equal((await d.q('select 1 from matches where id = $1', [m.id])).length, 0);
  assert.equal((await playOf(d, w)).cup, null); await d.tx(q => practise(q, 0, w.id)); assert.ok(await n('seats') > 0); assert.ok(friend);
});

test('codes cannot be tried one by one, and a count for the whole day is not forgotten halfway', async () => {
  const w = (await whoIs(d.q, await token()))!, secret = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', good = () => codeAt(secret, Math.floor(now().getTime() / 30000)), bad = () => String((Number(good()) + 1) % 1e6).padStart(6, '0');
  for (let i = 0; i < 10; i++) await assert.rejects(secondStep(d.q, w.id, secret, { otp: bad() }), no('two-wrong')); await assert.rejects(secondStep(d.q, w.id, secret, { otp: good() }), no('slow'), 'not even the right one'); jump(HOUR); await secondStep(d.q, w.id, secret, { otp: good() });
  jump(DAY - (now().getTime() % DAY)); for (let i = 0; i < 3; i++) await limit(d.q, 'day:someone', 3, DAY); jump(20 * HOUR); for (let i = 0; i < 1500; i++) await limit(d.q, `noise:${i}`, 9, MINUTE); await assert.rejects(limit(d.q, 'day:someone', 3, DAY), no('slow')); jump(5 * HOUR); await limit(d.q, 'day:someone', 3, DAY);
});
