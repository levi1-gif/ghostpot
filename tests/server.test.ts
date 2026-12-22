// Run with: npm test. It uses a throwaway database in memory, or a real Postgres when DATABASE_URL is set.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { OTHER, PLACES, PRIZE, PROOF_FROM, TEAM, gameName, inWords } from '../lib/data.ts';
import { linkTo, readName } from '../lib/links.ts';
import { nameIn, pageFor } from '../lib/names.ts';
import { readLink } from '../lib/stream.ts';
import { DAY, HOUR, MINUTE, SECOND, jump, now } from '../server/clock.ts';
import { LONGEST, QUIET, canAir, keepAir, seatAt, startAir, stopAir, tidyAir } from '../server/air.ts';
import { LONGEST_LINE, linesOf, say, unsay } from '../server/chat.ts';
import { FINAL, enter as join, leave, openCups, practise, refresh, sayHere, skip, startOf, type Match } from '../server/cups.ts';
import { db, shut, type Db, type Q } from '../server/db.ts';
import { accept as take, challenge as call, claim, goLive, prove, quit, rule, setTime } from '../server/matches.ts';
import { earned, giftPlayer, giftSide, testCoins, toSend } from '../server/gifts.ts';
import { balance, move, player as purse } from '../server/money.ts';
import { claimOwner, closeAccount, dropLinks, goodName, goodPassword, guest, keepGhost, logIn, newPassword, recover, showLinks, signIn, signUp, tagFor, usedIn, whoIs, type Who } from '../server/players.ts';
import { doorOf, goIn, leaveTeam, look, makeTeam, pickRival, removeFromTeam, setAgainst, teamsNow } from '../server/teams.ts';
import { askHost, doneHost, reachable } from '../server/hosts.ts';
import { codeAt, toB32, twoIsOn, twoOff, twoOn, twoStart } from '../server/two.ts';
import { cupsNow, eventsListed, inviteOf, ownerRoom, playOf, playerPage, ranks, unmask, wallet, watch } from '../server/views.ts';

let d: Db;
before(async () => { process.env.PGLITE_DIR = 'memory'; d = await db(); });
after(shut);

const LOOK = '0-1-0-0-0-7', PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]);
const ghost = async (): Promise<Who> => { const id = await d.tx(q => guest(q, { name: '', look: LOOK, adult: true, terms: true })); return (await whoIs(d.q, await signIn(d.q, id)))!; };
// every game name in these tests is the same, except where the names are what is being tested
const TAG = 'Some Ghost, PS5', enter = (q: Q, id: string, me: string) => join(q, id, me, TAG), challenge = (q: Q, me: string, game: number, at?: unknown) => call(q, me, game, at, TAG), accept = (q: Q, invite: string, me: string, practice: boolean) => take(q, invite, me, practice, TAG);
let made = 0;
const form = (email = `Player${++made}@Example.com`) => ({ name: `Tester ${++made}`, look: LOOK, adult: true, terms: true, email, password: 'a long enough one' });
const account = async (): Promise<Who> => (await whoIs(d.q, (await signUp(d.tx, form())).token))!;
const cup = async (game: number, day = 0) => { await cupsNow(d, null); return (await d.q<{ id: string }>("select id from cups where status = 'open' and game = $1 and day = $2", [game, day]))[0].id; };
// a practice cup, already drawn
const solo = async (game: number, me: Who) => { await d.tx(q => practise(q, game, me.id)); return (await playOf(d, me)).cup!.id; };
// a cup with these people in it, started at its time
// everybody in it says they are here ten minutes before, and then its time comes
const starts = async (id: string) => { const [c] = await d.q<{ starts_at: Date }>('select starts_at from cups where id = $1', [id]); jump(c.starts_at.getTime() - now().getTime() - 10 * MINUTE); for (const p of await d.q<{ player_id: string }>('select player_id from seats where cup_id = $1', [id])) await d.tx(q => sayHere(q, id, p.player_id)); jump(10 * MINUTE + SECOND); await d.tx(q => refresh(q, id)); };
const group = async (game: number, day: number, people: Who[]) => { const id = await cup(game, day); for (const g of people) await d.tx(q => enter(q, id, g.id)); await starts(id); return id; };
const readyIn = (id: string) => d.q<Match>("select * from matches where cup_id = $1 and status = 'ready' order by round, slot", [id]);
// both score screens, for the late rounds that ask for them. Two people alone in a cup can meet as late as the final
const scores = async (id: string) => { const [m] = await d.q<Match>('select * from matches where id = $1', [id]); if (m.round >= PROOF_FROM) for (const p of [m.a!, m.b!]) await d.tx(q => prove(q, id, p, 'score', { picture: PNG })); };
// everybody plays until the cup is won, and champ wins every match
async function playOut(id: string, champ: string) {
  for (let go = 0; go < 40; go++) {
    const all = await readyIn(id); if (!all.length) return;
    for (const m of all) { const a = m.b !== champ; await scores(m.id); await answer(m.id, m.a!, a ? 'won' : 'lost'); await answer(m.id, m.b!, a ? 'lost' : 'won'); }
  }
}
const shutFor = async (email: string) => (await d.q<{ closed_until: Date | null }>('select p.closed_until from players p join people e on e.player_id = p.id where lower(e.email) = $1', [email.toLowerCase()]))[0].closed_until;
const no = (code: string) => (e: unknown) => (e as { code?: string }).code === code || assert.fail(`wanted ${code}, got ${(e as Error).message}`);
const money = async (id: string) => balance(d.q, purse(id));
const answer = (m: string, who: string, said: string, practice?: string) => d.tx(q => claim(q, m, who, said, practice));
const soon = () => jump(3 * SECOND);
async function win(me: Who) {
  const m = (await playOf(d, me)).match!;
  if (m.round >= PROOF_FROM && !m.friend) await d.tx(q => prove(q, m.id, me.id, 'score', { sample: true }));
  await answer(m.id, me.id, 'won'); soon(); return (await playOf(d, me)).last!;
}

test('the money record always balances and cannot be rewritten', async () => {
  const g = await ghost(), pay = () => move(d.q, `won:${g.id}`, 'prize', null, [['mint', -700], [purse(g.id), 700]]); assert.equal(await money(g.id), 0, 'coins are only ever won');
  assert.equal(await pay(), true); assert.equal(await pay(), false, 'the same reason never pays twice');
  assert.equal(await money(g.id), 700);
  await assert.rejects(d.q('update lines set amount = 1 where account = $1', [purse(g.id)]), /cannot be changed/);
  await assert.rejects(d.q('delete from transfers'), /cannot be changed/);
  await assert.rejects(d.tx(async q => { const [t] = await q("insert into transfers (key, what, at) values ('bad', 'bad', now()) returning id"); await q('insert into lines (transfer_id, account, amount) values ($1, $2, 500)', [t.id, purse(g.id)]); }), /does not balance/);
  assert.equal(await money(g.id), 700);
});

test('a full cup: twenty people, the draw, five rounds and the prize', async () => {
  const id = await cup(0), people = await Promise.all(Array.from({ length: PLACES }, ghost)), me = people[7];
  for (const g of people) await d.tx(q => enter(q, id, g.id));
  assert.equal((await d.q('select status from cups where id = $1', [id]))[0].status, 'open', 'full, and it still keeps to its time'); await starts(id);
  assert.equal(await money(me.id), 0, 'nobody pays to get in'); assert.equal((await playOf(d, me)).cup!.prize, PRIZE);
  const all = await d.q<Match>('select * from matches where cup_id = $1', [id]);
  assert.equal(all.length, 31); assert.deepEqual([0, 1, 2, 3, 4].map(r => all.filter(m => m.round === r).length), [16, 8, 4, 2, 1]); assert.equal(all.filter(m => m.how === 'walkover').length, 32 - PLACES, 'one free pass at most');
  const first = (await playOf(d, me)).match ?? all.find(m => m.a === me.id || m.b === me.id)!; await playOut(id, me.id);
  const end = (await playOf(d, me)).last!; assert.ok(end.final); assert.equal(end.end, 'won'); assert.equal(end.prize, PRIZE);
  assert.equal(await money(me.id), PRIZE); assert.equal(await balance(d.q, 'house'), 0, 'the site keeps nothing'); for (const g of people) if (g !== me) assert.equal(await money(g.id), 0);
  const r = await ranks(d.q, 0, me); assert.equal(r.me!.won, 5 - first.round); assert.equal(r.me!.lost, 0); assert.equal(r.top.reduce((n, x) => n + x.won, 0), Math.min(PLACES - 1, r.top.reduce((n, x) => n + x.won, 0)));
  await d.tx(q => refresh(q, id)); assert.equal(await money(me.id), PRIZE, 'the prize is paid once');
  assert.equal((await playOf(d, me)).cup, null, 'free to enter another one');
});

test('a small cup: the prize is the same however many come, and empty places are walked through', async () => {
  const people = await Promise.all([ghost(), ghost(), ghost()]), [a] = people, id = await group(2, 1, people);
  assert.equal((await playOf(d, a)).cup!.taken, 3, 'practice ghosts are never counted');
  await assert.rejects(d.tx(q => leave(q, id, a.id)), no('started'));
  for (const m of await readyIn(id)) for (const s of [m.a, m.b]) assert.ok(people.some(p => p.id === s), 'nobody real ever waits for a practice ghost');
  await playOut(id, a.id); const end = (await playOf(d, a)).last!; assert.ok(end.final); assert.equal(end.end, 'won'); assert.equal(end.prize, PRIZE);
  assert.equal(await money(a.id), PRIZE);
  const tally = await d.q<{ won: number; lost: number }>('select won, lost from records where player_id = any($1)', [people.map(p => p.id)]); assert.equal(tally.reduce((n, r) => n + r.won, 0), 2, 'three people play two matches'); assert.equal(tally.reduce((n, r) => n + r.lost, 0), 2);
});

test('nobody else comes: you are told, and the cup moves on', async () => {
  const me = await ghost(), id = await group(4, 1, [me]);
  const p = await playOf(d, me); assert.equal(p.cup, null); assert.equal(p.alone, 4); const [c] = await d.q('select status, starts_at from cups where id = $1', [id]); assert.equal(c.status, 'open'); assert.ok(c.starts_at > now());
  await d.tx(q => enter(q, id, me.id)); assert.equal((await playOf(d, me)).alone, null);
});

test('a practice cup: no coins, no prize, nothing on the leaderboard', async () => {
  const me = await ghost(), id = await solo(0, me); let end, p = await playOf(d, me);
  assert.equal(p.cup!.practice, true); assert.equal(p.cup!.taken, 1); assert.ok(p.match!.them!.practice); assert.equal(p.match!.prize, 0); assert.equal(p.match!.by, null);
  for (let i = p.match!.round; i <= FINAL; i++) { end = await win(me); assert.equal(end.end, 'won'); assert.equal(end.round, i); }
  assert.ok(end!.final); assert.equal(await money(me.id), 0); assert.equal((await ranks(d.q, -1, me)).me, null); assert.equal((await watch(d, null)).champions.length, 2, 'and nothing on the Watch page');
  const other = await ghost(); await assert.rejects(d.tx(q => enter(q, id, other.id)), no('gone'));
  await solo(1, me); await assert.rejects(d.tx(q => practise(q, 1, me.id)), no('busy')); const again = (await playOf(d, me)).cup!.id; await d.tx(q => leave(q, again, me.id)); p = await playOf(d, me); assert.equal(p.cup, null); assert.equal(p.last?.id, end!.id, 'stopping is not a loss');
});

test('losing puts you out and the cup plays on to a winner', async () => {
  const me = await ghost(), id = await solo(1, me);
  const m = (await playOf(d, me)).match!; await answer(m.id, me.id, 'lost'); soon();
  const p = await playOf(d, me); assert.equal(p.last!.end, 'lost'); assert.equal(p.cup, null);
  assert.equal((await d.q('select status from cups where id = $1', [id]))[0].status, 'won'); assert.equal(await money(me.id), 0);
});

test('a draw is played again with a new code', async () => {
  const me = await ghost(); await solo(1, me);
  const m = (await playOf(d, me)).match!; await answer(m.id, me.id, 'draw'); soon();
  const n = (await playOf(d, me)).match!; assert.equal(n.id, m.id); assert.equal(n.again, 1); assert.equal(n.why, 'draw'); assert.notEqual(n.code, m.code); assert.equal(n.said, null);
});

test('from the quarter-finals on, no answer without a score screen', async () => {
  const me = await ghost(); await solo(2, me);
  while ((await playOf(d, me)).match!.round < PROOF_FROM) await win(me);
  const m = (await playOf(d, me)).match!; await assert.rejects(answer(m.id, me.id, 'won'), no('score'));
  await assert.rejects(d.tx(q => prove(q, m.id, me.id, 'score', { picture: Buffer.from('<script>alert(1)</script>') })), no('picture'));
  await d.tx(q => prove(q, m.id, me.id, 'score', { picture: PNG })); await answer(m.id, me.id, 'won'); soon();
  assert.equal((await playOf(d, me)).last!.end, 'won');
});

test('a dispute with a practice ghost goes to the practice referee', async () => {
  const me = await ghost(); await solo(3, me);
  const m = (await playOf(d, me)).match!; await answer(m.id, me.id, 'won', 'disagree'); soon();
  assert.equal((await playOf(d, me)).match!.status, 'disputed');
  await assert.rejects(d.tx(q => prove(q, m.id, me.id, 'recording', { link: 'javascript:alert(1)' })), no('link'));
  await d.tx(q => prove(q, m.id, me.id, 'recording', { sample: true })); jump(5 * SECOND);
  const p = await playOf(d, me); assert.equal(p.last!.end, 'won'); assert.equal(p.last!.how, 'referee'); assert.equal(p.match!.round, m.round + 1);
});

test('only one person gets the last place, however many press at once', async () => {
  const id = await cup(0, 2), early = await Promise.all(Array.from({ length: PLACES - 1 }, ghost)); for (const g of early) await d.tx(q => enter(q, id, g.id));
  const late = await Promise.all(Array.from({ length: 6 }, ghost)), got = await Promise.allSettled(late.map(g => d.tx(q => enter(q, id, g.id))));
  assert.equal(got.filter(r => r.status === 'fulfilled').length, 1);
  got.forEach(r => r.status === 'rejected' && no('full')(r.reason));
  assert.equal((await d.q('select status from cups where id = $1', [id]))[0].status, 'open'); await starts(id);

  // twenty real people: nobody meets a practice ghost, so every way two people can differ can be tried here
  const people = [...early, ...late], at = async () => d.q<Match>("select * from matches where cup_id = $1 and status = 'ready' order by round, slot", [id]), who = (x: string | null) => people.find(p => p.id === x)!;
  let [m, n, o] = await at();
  await answer(m.id, m.a!, 'won');
  const seen = (await playOf(d, who(m.b))).match!; assert.equal(seen.answered, true); assert.ok(!JSON.stringify(seen).includes('"won"') || seen.said === null, 'you are told that they answered, never what'); assert.equal(seen.said, null);
  await assert.rejects(answer(m.id, m.a!, 'lost'), no('said')); await assert.rejects(answer(m.id, n.a!, 'won'), no('gone'));
  await answer(m.id, m.b!, 'won'); assert.equal((await playOf(d, who(m.a))).match!.status, 'disputed');
  await assert.rejects(d.tx(q => rule(q, m.id, n.a!, 'a')), no('playing')); const judge = await ghost();
  await assert.rejects(d.tx(q => prove(q, m.id, m.a!, 'recording', { sample: true })), no('sample'));
  assert.equal((await ownerRoom(d.q)).fights.filter(f => f.id === m.id).length, 1);
  await d.tx(q => rule(q, m.id, judge.id, 'b')); assert.equal((await playOf(d, who(m.b))).last!.end, 'won'); assert.equal((await playOf(d, who(m.a))).last!.end, 'lost');
  await assert.rejects(d.tx(q => rule(q, m.id, judge.id, 'a')), no('closed'));

  // no referee comes: the only one with a recording goes through
  await answer(n.id, n.a!, 'won'); await answer(n.id, n.b!, 'won'); await d.tx(q => prove(q, n.id, n.b!, 'recording', { link: 'https://youtu.be/aaaaaaaaaaa' })); jump(31 * MINUTE);
  const r = (await playOf(d, who(n.b))).last!; assert.equal(r.end, 'won'); assert.equal(r.how, 'proof');
});

test('somebody who never answers is out, and two liars cannot hold a cup up for ever', async () => {
  const id = await cup(2, 2), people = await Promise.all(Array.from({ length: PLACES }, ghost)); for (const g of people) await d.tx(q => enter(q, id, g.id)); await starts(id);
  const ready = await d.q<Match>("select * from matches where cup_id = $1 and status = 'ready' order by round, slot", [id]), [m, n] = ready, who = (x: string | null) => people.find(p => p.id === x)!;
  jump(20 * MINUTE); await answer(m.id, m.a!, 'won'); jump(4 * MINUTE);
  assert.equal((await playOf(d, who(m.a))).last, null, 'the other one still gets five minutes after the first answer'); jump(2 * MINUTE);
  const p = (await playOf(d, who(m.a))).last!; assert.equal(p.end, 'won'); assert.equal(p.how, 'late');
  // by now nobody else had answered either, so the server settled all of those
  assert.equal((await d.q('select count(*)::int as n from matches where id = any($1) and status = $2', [ready.map(x => x.id), 'ready']))[0].n, 0);
  for (let go = 0; go < 40 && (await d.tx(q => refresh(q, id)))!.status === 'playing'; go++) jump(HOUR);
  assert.notEqual((await d.q('select status from cups where id = $1', [id]))[0].status, 'playing', 'an empty cup still ends'); assert.ok(n);

  const two = await cup(4, 2), more = await Promise.all(Array.from({ length: PLACES }, ghost)); for (const g of more) await d.tx(q => enter(q, two, g.id)); await starts(two);
  const [x] = await d.q<Match>("select * from matches where cup_id = $1 and status = 'ready' order by round, slot", [two]);
  for (let go = 0; go <= 2; go++) { await answer(x.id, x.a!, 'won'); await answer(x.id, x.b!, 'won'); jump(31 * MINUTE); await d.tx(q => refresh(q, two)); }
  const [done] = await d.q<Match>('select * from matches where id = $1', [x.id]); assert.equal(done.status, 'decided'); assert.equal(done.how, 'coin');
});

test('you can leave and come back, until the cup starts', async () => {
  const me = await ghost(), id = await cup(4); await d.tx(q => enter(q, id, me.id));
  await assert.rejects(d.tx(q => enter(q, id, me.id)), no('busy'));
  await d.tx(q => leave(q, id, me.id)); await assert.rejects(d.tx(q => leave(q, id, me.id)), no('gone'));
  await d.tx(q => enter(q, id, me.id)); assert.equal((await d.q('select count(*)::int as n from seats where cup_id = $1 and player_id = $2', [id, me.id]))[0].n, 1);
});

test('two tabs cannot enter two cups', async () => {
  const me = await ghost(), [a, b] = [await cup(0, 1), await cup(3, 1)], got = await Promise.allSettled([a, b, a, b].map(id => d.tx(q => enter(q, id, me.id))));
  assert.equal(got.filter(r => r.status === 'fulfilled').length, 1); assert.deepEqual((await wallet(d.q, me)).lines, [], 'entering moves no coins');
});

test('only a practice cup can be skipped to the final', async () => {
  const me = await ghost(), id = await solo(3, me); await d.tx(q => skip(q, id, me.id));
  const p = await playOf(d, me); assert.equal(p.match!.round, FINAL); assert.equal(p.last, null); await win(me); assert.equal(await money(me.id), 0); assert.equal((await ranks(d.q, -1, me)).me, null);
  const two = await group(1, 1, [await ghost(), await ghost()]), [m] = await readyIn(two); await assert.rejects(d.tx(q => skip(q, two, m.a!)), no('others'));
});

test('a cup starts by itself when its time comes, and whoever never answers is out', async () => {
  const a = await ghost(), b = await ghost(), id = await cup(0, 0), other = await cup(3, 0); for (const g of [a, b]) await d.tx(q => enter(q, id, g.id));
  await starts(id); await cupsNow(d, null); assert.equal((await playOf(d, a)).cup!.status, 'playing');
  const [o] = await d.q('select status, starts_at from cups where id = $1', [other]); assert.equal(o.status, 'open'); assert.ok(o.starts_at > now()); assert.equal((await d.q("select count(*)::int as n from cups where status = 'open'"))[0].n, 15, 'and a new one opens in its place');
  const m = (await playOf(d, a)).match!; assert.equal(new Date(m.from!).getTime() - now().getTime() <= 3 * MINUTE, true); assert.equal(new Date(m.by!).getTime() - new Date(m.from!).getTime(), 20 * MINUTE);
  await scores(m.id); await answer(m.id, b.id, 'won'); jump(24 * MINUTE); const lost = await playOf(d, a); assert.equal(lost.last!.how, 'late'); assert.equal(lost.last!.end, 'lost'); assert.equal(lost.cup, null); assert.equal((await ranks(d.q, 0, b)).me!.won, 1); assert.equal(await money(b.id), PRIZE);
  jump(2 * DAY); assert.equal((await playOf(d, a)).last, null);
});

test('a free match between friends', async () => {
  const a = await ghost(), b = await ghost(), c = await ghost(), { invite } = await d.tx(q => challenge(q, a.id, 0));
  assert.deepEqual((({ mine, open }) => ({ mine, open }))(await inviteOf(d.q, invite, a)), { mine: true, open: true });
  await assert.rejects(d.tx(q => accept(q, invite, a.id, false)), no('self')); await assert.rejects(d.tx(q => accept(q, invite, b.id, true)), no('gone'));
  const both = await Promise.allSettled([b, c].map(x => d.tx(q => accept(q, invite, x.id, false)))); assert.equal(both.filter(r => r.status === 'fulfilled').length, 1);
  const foe = both[0].status === 'fulfilled' ? b : c, m = (await playOf(d, a)).match!; await answer(m.id, a.id, 'won'); await answer(m.id, foe.id, 'won');
  assert.equal((await playOf(d, a)).last!.end, 'void', 'different answers: it does not count'); assert.equal((await ranks(d.q, -1, a)).me, null);
  const again = await d.tx(q => challenge(q, a.id, 2)); await d.tx(q => accept(q, again.invite, a.id, true)); const x = (await playOf(d, a)).match!; assert.ok(x.them!.practice); await answer(x.id, a.id, 'lost'); soon(); assert.equal((await playOf(d, a)).last!.end, 'lost');
  await d.tx(q => challenge(q, a.id, 2)); await d.tx(async q => quit(q, (await playOf({ ...d, q, tx: w => w(q) }, a)).match!.id, a.id)); assert.equal((await playOf(d, a)).match, null);
});

test('players pick when to play', async () => {
  const a = await ghost(), b = await ghost(), at = (h: number) => new Date(now().getTime() + h * HOUR).toISOString(), time = (m: string, who: Who, w: object) => d.tx(q => setTime(q, m, who.id, w));
  await assert.rejects(d.tx(q => challenge(q, a.id, 0, at(-1))), no('time')); await assert.rejects(d.tx(q => challenge(q, a.id, 0, at(24 * 15))), no('time')); await assert.rejects(d.tx(q => challenge(q, a.id, 0, 'soon')), no('time'));
  const { invite } = await d.tx(q => challenge(q, a.id, 0, at(48))); assert.equal((await inviteOf(d.q, invite, b)).playAt!.slice(0, 13), at(48).slice(0, 13)); await d.tx(q => accept(q, invite, b.id, false));
  let p = await playOf(d, a); assert.equal(p.match, null); assert.equal(p.later.length, 1, 'it waits in the diary'); const m = p.later[0]; assert.equal((await playOf(d, a, m.id)).match!.id, m.id, 'and can be opened from there');
  const id = await cup(1, 2); await d.tx(q => enter(q, id, a.id)); await d.tx(q => leave(q, id, a.id));
  await time(m.id, a, { at: at(50) }); await assert.rejects(time(m.id, a, { agree: true }), no('nothing')); assert.deepEqual((await playOf(d, b)).later[0].asked!.mine, false); assert.equal((await playOf(d, b)).later[0].playAt, m.playAt, 'the old time stands until both agree');
  await time(m.id, b, { agree: true }); p = await playOf(d, a); assert.notEqual(p.later[0].playAt, m.playAt); assert.equal(p.later[0].asked, null);
  jump(49.9 * HOUR); assert.equal((await playOf(d, a)).match!.id, m.id, 'on, ten minutes before'); await answer(m.id, a.id, 'won'); await answer(m.id, b.id, 'lost'); assert.equal((await playOf(d, a)).last!.end, 'won'); await assert.rejects(time(m.id, a, { at: at(1) }), no('closed'));
  for (let i = 0; i < 5; i++) await d.tx(q => challenge(q, a.id, 0, at(20 + i))); await assert.rejects(d.tx(q => challenge(q, a.id, 0, at(30))), no('busy'));

  // in a cup: the clock waits for the time they agreed on, and no longer
  const two = await cup(2, 1), all = await Promise.all(Array.from({ length: PLACES }, ghost)); for (const g of all) await d.tx(q => enter(q, two, g.id)); await starts(two);
  const [x] = await d.q<Match>("select * from matches where cup_id = $1 and status = 'ready' order by round, slot", [two]), who = (s: string | null) => all.find(g => g.id === s)!;
  await assert.rejects(time(x.id, who(x.a), { at: at(30) }), no('time')); await time(x.id, who(x.a), { at: at(3) }); await time(x.id, who(x.b), { agree: true });
  jump(3 * HOUR + 10 * MINUTE); await d.tx(q => refresh(q, two)); assert.equal((await d.q('select status from matches where id = $1', [x.id]))[0].status, 'ready'); jump(11 * MINUTE); await d.tx(q => refresh(q, two)); assert.equal((await d.q('select how from matches where id = $1', [x.id]))[0].how, 'late');
});

test('streaming: only real accounts go live, and only with a link we can show', async () => {
  assert.deepEqual(readLink('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3'), { site: 'youtube', id: 'dQw4w9WgXcQ' }); assert.deepEqual(readLink('youtube.com/live/dQw4w9WgXcQ?si=x'), { site: 'youtube', id: 'dQw4w9WgXcQ' }); assert.deepEqual(readLink('twitch.tv/Some_Ghost'), { site: 'twitch', id: 'some_ghost' });
  for (const bad of ['https://evil.com/watch?v=dQw4w9WgXcQ', 'https://youtube.com.evil.com/live/dQw4w9WgXcQ', 'https://youtube.com/@me', 'https://twitch.tv/videos/123', 'javascript:alert(1)', '', 'twitch.tv/a"><b>']) assert.equal(readLink(bad), null, bad);
  const g = await ghost(), me = await account(); await group(4, 2, [g, me]);
  const mine = (await playOf(d, me)).match!, theirs = (await playOf(d, g)).match!;
  await assert.rejects(goLive(d.tx, theirs.id, g, 'twitch.tv/some_ghost'), no('guest')); await assert.rejects(goLive(d.tx, mine.id, me, 'https://example.com'), no('link'));
  await goLive(d.tx, mine.id, me, 'twitch.tv/some_ghost'); let w = await watch(d, null); assert.equal(w.shows.length, 1); assert.equal(w.shows[0].live, true); assert.ok(w.cups.length === 15);
  await goLive(d.tx, mine.id, me, null); w = await watch(d, null); assert.equal(w.shows.length, 0);
});

test('names, and who sees what', async () => {
  for (const bad of ['ab', 'a'.repeat(17), '<b>x</b>', 'Sh1t Head', 'The Referee', 'GhostCup']) assert.throws(() => goodName(bad), no('name'), bad); assert.equal(goodName('  Night   Bus 2 '), 'Night Bus 2');
  await assert.rejects(d.tx(q => guest(q, { look: LOOK, adult: false, terms: true })), no('adult')); await assert.rejects(d.tx(q => guest(q, { look: '99-0-0-0-0-0', adult: true, terms: true })), no('look'));
  const g = await ghost(), owner = await account(), me = (await whoIs(d.q, (await signUp(d.tx, form('someone@example.com'))).token))!;
  const room = JSON.stringify([await ownerRoom(d.q), await cupsNow(d, g), await ranks(d.q, -1, g), await watch(d, g)]); assert.ok(!/example\.com/i.test(room), 'an email is never sent along');
  assert.deepEqual(await unmask(d.q, owner.id, me.id), { email: 'someone@example.com' }); assert.equal((await d.q('select count(*)::int as n from looks where owner_id = $1 and player_id = $2', [owner.id, me.id]))[0].n, 1, 'and asking for one is written down'); await assert.rejects(unmask(d.q, owner.id, g.id), no('guest'));
});

test('accounts: create one, sign in, forget the password, get back in', async () => {
  const f = form('Ada@Example.com'), { recovery, token } = await signUp(d.tx, f), me = (await whoIs(d.q, token))!; assert.equal(me.kind, 'account'); assert.equal(await money(me.id), 0); assert.match(recovery, /^(\w{4}-){3}\w{4}$/);
  const [kept] = await d.q<{ email: string; password: string; recovery: string }>('select email, password, recovery from people where player_id = $1', [me.id]); assert.equal(kept.email, 'ada@example.com'); assert.ok(!kept.password.includes(f.password) && !kept.recovery.includes(recovery), 'neither is kept as it was typed');
  assert.equal((await whoIs(d.q, await logIn(d.q, { email: ' ADA@example.com ', password: f.password })))!.id, me.id);
  for (const bad of [{ email: f.email, password: 'a long enough two' }, { email: 'nobody@example.com', password: f.password }, { email: f.email }]) await assert.rejects(logIn(d.q, bad), no('wrong'));   // the same answer, so nobody can find out which emails have an account
  await assert.rejects(signUp(d.tx, { ...form('ADA@example.com') }), no('known')); await assert.rejects(signUp(d.tx, { ...form(), name: f.name.toUpperCase() }), no('taken')); assert.equal((await d.q("select count(*)::int as n from people where lower(email) = 'ada@example.com'"))[0].n, 1);
  for (const [email, password, why] of [['ada', f.password, 'email'], ['a@b', f.password, 'email'], ['x@example.com', 'short', 'password'], ['x@example.com', 'Password123', 'password'], ['longenough@example.com', 'longenough@example.com', 'password']]) await assert.rejects(signUp(d.tx, { ...form(email), password }), no(why), `${email} ${password}`);
  await assert.rejects(signUp(d.tx, { ...form(), adult: false }), no('adult')); await assert.rejects(signUp(d.tx, { ...form(), terms: false }), no('terms'));

  await assert.rejects(recover(d.tx, d.q, { email: f.email, code: 'AAAA-AAAA-AAAA-AAAA', password: 'another good one' }), no('wrong')); await assert.rejects(recover(d.tx, d.q, { email: 'nobody@example.com', code: recovery, password: 'another good one' }), no('wrong'));
  const back = await recover(d.tx, d.q, { email: f.email, code: recovery.toLowerCase().replace(/-/g, ' '), password: 'another good one' }); assert.equal((await whoIs(d.q, back.token))!.id, me.id); assert.equal(await whoIs(d.q, token), null, 'everybody else is signed out');
  await assert.rejects(logIn(d.q, f), no('wrong')); await logIn(d.q, { email: f.email, password: 'another good one' }); await assert.rejects(recover(d.tx, d.q, { email: f.email, code: recovery, password: 'and another one' }), no('wrong')); assert.notEqual(back.recovery, recovery);
});

test('a guest makes an account and keeps the same ghost', async () => {
  const g = await ghost(), id = await cup(2, 2); await d.tx(q => enter(q, id, g.id)); const f = form(); await keepGhost(d.tx, g, f);
  const me = (await whoIs(d.q, await logIn(d.q, f)))!; assert.equal(me.id, g.id); assert.equal(me.name, g.name); assert.equal(me.kind, 'account'); assert.equal((await playOf(d, me)).cup!.id, id);
  await assert.rejects(keepGhost(d.tx, me, form()), no('keep')); const h = await ghost(); await assert.rejects(keepGhost(d.tx, h, form(f.email)), no('known')); assert.equal((await d.q('select kind from players where id = $1', [h.id]))[0].kind, 'guest', 'half an account is never made');
});

test('the owner is whoever has the key, once, and can close an account', async () => {
  process.env.OWNER_KEY_PRINT = createHash('sha256').update('ABCDEFGH').digest('base64url');
  const a = await account(), b = await account(), g = await ghost(), own = (who: Who, key: string) => d.tx(q => claimOwner(q, who, key));
  await assert.rejects(own(a, 'ABCDEFGX'), no('key')); await assert.rejects(own(a, ''), no('key')); await assert.rejects(own(g, 'ABCDEFGH'), no('guest')); assert.equal(a.owner, false);
  await own(a, 'abcd-efgh'); await assert.rejects(own(b, 'ABCDEFGH'), no('taken')); assert.equal((await d.q('select count(*)::int as n from players where owner'))[0].n, 1);
  const f = form(), { token } = await signUp(d.tx, f), bad = (await whoIs(d.q, token))!; await d.tx(q => closeAccount(q, a, bad.id, true)); assert.equal(await whoIs(d.q, token), null); await assert.rejects(logIn(d.q, f), no('shut'));
  await d.tx(q => closeAccount(q, a, bad.id, false)); await logIn(d.q, f); await assert.rejects(d.tx(q => closeAccount(q, a, a.id, true)), no('self')); await d.q('update players set owner = false');
});

test('two accounts in one browser are shown to the owner, and to nobody else', async () => {
  const a = await signUp(d.tx, form()), b = await signUp(d.tx, form()), c = await signUp(d.tx, form()), g = await ghost(), mark = 'x'.repeat(22), all = await Promise.all([a, b, c].map(x => whoIs(d.q, x.token)));
  for (const t of [a.token, b.token, b.token, await signIn(d.q, g.id)]) await usedIn(d.q, mark, t); await usedIn(d.q, 'y'.repeat(22), c.token);
  const seen = new Map((await ownerRoom(d.q)).people.map(p => [p.id, p.twins]));
  assert.deepEqual(seen.get(all[0]!.id), [all[1]!.name]); assert.deepEqual(seen.get(all[1]!.id), [all[0]!.name]); assert.deepEqual(seen.get(all[2]!.id), []); assert.deepEqual(seen.get(g.id), [], 'a guest is not a second account');
  assert.ok(!(await d.q('select 1 from browsers where mark = $1', [mark])).length, 'only a fingerprint of the number is kept');
});

test('2-step sign-in: the codes match the standard, a password alone is not enough, a code works once, and the owner key stands in for a lost phone', async () => {
  // the sample codes from RFC 6238, the standard every authenticator app follows
  const sample = toB32(Buffer.from('12345678901234567890')); assert.equal(sample, 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
  assert.equal(codeAt(sample, 1), '287082'); assert.equal(codeAt(sample, 37037036), '081804'); assert.equal(codeAt(sample, 41152263), '005924');

  process.env.OWNER_KEY_PRINT = createHash('sha256').update('ABCDEFGH').digest('base64url'); await d.q('update players set owner = false');
  const f = form(), { token, recovery } = await signUp(d.tx, f), other = await logIn(d.q, f), me = { ...(await whoIs(d.q, token))!, owner: true };
  await d.tx(q => claimOwner(q, me, 'ABCDEFGH'));
  const s = await twoStart(d.q, me), right = () => codeAt(s.secret, Math.floor(now().getTime() / 30000)), wrong = () => String((Number(right()) + 500000) % 1000000).padStart(6, '0');
  assert.match(s.uri, /^otpauth:\/\/totp\/GhostCup%3ATester%20\d+\?secret=[A-Z2-7]{32}&issuer=GhostCup/); assert.ok(s.qr.length >= 21 && s.qr.every(r => /^[01]+$/.test(r) && r.length === s.qr.length));
  assert.equal(await twoIsOn(d.q, me), false, 'not on until a code shows the phone has it'); await logIn(d.q, f);
  await assert.rejects(twoOn(d.q, me, token, wrong()), no('two-wrong')); await twoOn(d.q, me, token, right());
  assert.ok(await twoIsOn(d.q, me)); assert.ok(await whoIs(d.q, token), 'still in here'); assert.equal(await whoIs(d.q, other), null, 'out everywhere else');

  await assert.rejects(logIn(d.q, f), no('two'), 'the password alone'); await assert.rejects(logIn(d.q, { ...f, password: 'not the password', otp: right() }), no('wrong'));
  await assert.rejects(logIn(d.q, { ...f, otp: wrong() }), no('two-wrong')); await assert.rejects(logIn(d.q, { ...f, otp: right() }), no('two-wrong'), 'the code that turned it on was used up');
  jump(30 * SECOND); assert.ok(await whoIs(d.q, await logIn(d.q, { ...f, otp: right() })));
  await assert.rejects(logIn(d.q, { ...f, otp: right() }), no('two-wrong'), 'a code works once');
  await assert.rejects(recover(d.tx, d.q, { email: f.email, code: recovery, password: 'a new long password' }), no('two'), 'the recovery code alone does not get past it');
  jump(30 * SECOND); await recover(d.tx, d.q, { email: f.email, code: recovery, password: 'a new long password', otp: right() }); f.password = 'a new long password';

  // the owner lost their phone: the owner's key, with the password, turns it off. Nobody else's key works, and nobody else can use it
  await assert.rejects(logIn(d.q, { ...f, key: 'ABCDEFGX' }), no('two-wrong')); await logIn(d.q, { ...f, key: 'abcd-efgh' }); assert.equal(await twoIsOn(d.q, me), false);
  const g = form(), b = (await whoIs(d.q, (await signUp(d.tx, g)).token))!, t = await twoStart(d.q, b); await twoOn(d.q, b, 'x', codeAt(t.secret, Math.floor(now().getTime() / 30000)));
  await assert.rejects(logIn(d.q, { ...g, key: 'ABCDEFGH' }), no('two-wrong'), 'the key only stands in for the owner');

  // turning it off takes a code from the phone too
  const again = await twoStart(d.q, me); jump(30 * SECOND); const now2 = () => codeAt(again.secret, Math.floor(now().getTime() / 30000));
  await twoOn(d.q, me, token, now2()); await assert.rejects(twoOff(d.q, me, '123'), no('two-wrong')); jump(30 * SECOND); await twoOff(d.q, me, now2()); assert.equal(await twoIsOn(d.q, me), false); await logIn(d.q, f);
  await d.q('update players set owner = false');
});

test('passwords: the easy ones are refused, and changing it signs out everywhere else', async () => {
  for (const p of ['Password2026!', 'P@ssw0rd99', 'ghostcup1', 'aaaaaaaaaa', '08012345678', '1234567890', 'Chelsea123', 'short', 'danfo.king12', 'nightowl77']) assert.throws(() => goodPassword(p, 'danfo.king@example.com', 'Night Owl'), no('password'), p);
  for (const p of ['my dog eats plantain', 'Tr7!xkWq', 'lagosrainseason', 'kX9#mmvp2']) assert.equal(goodPassword(p, 'danfo.king@example.com', 'Night Owl'), p);
  const f = form(), { token } = await signUp(d.tx, f), other = await logIn(d.q, f), me = (await whoIs(d.q, token))!, next = 'a brand new long one';
  await assert.rejects(newPassword(d.tx, d.q, me, token, { old: 'not this one', password: next }), no('wrong')); await assert.rejects(newPassword(d.tx, d.q, me, token, { old: f.password, password: 'password1' }), no('password'));
  await newPassword(d.tx, d.q, me, token, { old: f.password, password: next });
  assert.ok(await whoIs(d.q, token), 'still in here'); assert.equal(await whoIs(d.q, other), null, 'out everywhere else');
  await assert.rejects(logIn(d.q, f), no('wrong')); await logIn(d.q, { ...f, password: next });
});

test('two players swap in-game names, and only while they have a match', async () => {
  const [a, b, c] = await Promise.all([ghost(), ghost(), ghost()]), id = await cup(3, 2);
  await assert.rejects(d.tx(q => join(q, id, a.id)), no('tag')); for (const bad of ['x', 'https://evil.com', 'me@example.com', '<b>hi</b>', 'a'.repeat(41), 'fuck you']) await assert.rejects(d.tx(q => join(q, id, a.id, bad)), no('tag'), bad); assert.equal(await money(a.id), 0);
  await d.tx(q => join(q, id, a.id, ' Danfo10,  PS5 ')); await d.tx(q => leave(q, id, a.id)); await d.tx(q => join(q, id, a.id)); await d.tx(q => join(q, id, b.id, 'Keke_7, PC'));
  assert.equal((await playOf(d, a)).match, null); await starts(id);
  const m = (await playOf(d, a)).match!; assert.equal(m.tag, 'Keke_7, PC'); assert.equal((await playOf(d, b)).match!.tag, 'Danfo10, PS5');
  assert.ok(!JSON.stringify([await watch(d, c), await cupsNow(d, c), await ranks(d.q, -1, c), await ownerRoom(d.q)]).includes('Danfo10'), 'nobody else sees it');
  await tagFor(d.q, b.id, 3, 'Keke_8, PC'); assert.equal((await playOf(d, a)).match!.tag, 'Keke_8, PC'); await scores(m.id); await answer(m.id, a.id, 'won'); await answer(m.id, b.id, 'lost'); assert.equal((await playOf(d, a)).last!.tag, null, 'and it is gone when the match is over');
});

test('a player page: the ghost, the record, and nothing about who it is', async () => {
  const f = form(), me = (await whoIs(d.q, (await signUp(d.tx, f)).token))!, [b, c] = [await ghost(), await ghost()], page = async (n = me.name) => (await playerPage(d.q, n))!;
  const none = await page(); assert.deepEqual([none.won, none.lost, none.place, none.cups, none.matches, none.links, none.in, none.live], [0, 0, null, [], [], [], null, false]); assert.equal(none.games.length, 5);
  assert.equal(nameIn(pageFor(me.name).split('/')[2]), me.name); assert.equal((await page(me.name.toUpperCase())).name, me.name); for (const bad of ['%E0%A4%A', 'a', '<b>hi</b>', "x' or 1=1", 'a'.repeat(40)]) assert.equal(nameIn(bad), null, bad);
  assert.equal(await playerPage(d.q, 'Nobody At All'), null); const [bot] = await d.q<{ name: string }>("select name from players where kind = 'practice' limit 1"); assert.equal(await playerPage(d.q, bot.name), null, 'practice ghosts have no page');
  const open = await cup(4, 1); await d.tx(q => enter(q, open, me.id)); assert.deepEqual((await page()).in, { id: open, event: null, game: 4, day: 1 }); await d.tx(q => leave(q, open, me.id));
  const id = await group(4, 1, [me, b]); await playOut(id, me.id); const after = await page(), theirs = await page(b.name);
  assert.deepEqual([after.won, after.lost, after.games[4].won, after.cups.length, after.cups[0].game, after.in], [1, 0, 1, 1, 4, null]); assert.ok(after.place! >= 1); assert.deepEqual([after.matches.length, after.matches[0].end, after.matches[0].kind, after.matches[0].them.name], [1, 'won', 'cup', b.name]); assert.deepEqual(after.of, { cup: 1, friend: 0, team: 0 });
  assert.deepEqual([theirs.won, theirs.lost, theirs.guest, theirs.cups.length, theirs.matches[0].end], [0, 1, true, 0, 'lost']);
  await solo(0, c); await win(c); assert.deepEqual((await page(c.name)).matches, [], 'practice is not on it');
  const all = JSON.stringify([after, theirs]).toLowerCase(); for (const secret of [f.email, f.password, me.id, b.id, TAG]) assert.ok(!all.includes(secret.toLowerCase()), 'never on the page');
});

test('being known: only what the player adds, and they can take it off', async () => {
  const me = await account(), g = await ghost(), show = (who: Who, f: object) => d.tx(q => showLinks(q, who, f as Record<string, unknown>)), links = async () => (await playerPage(d.q, me.name))!.links;
  await assert.rejects(show(g, { tiktok: '@me' }), no('guest'));
  assert.deepEqual(await show(me, { instagram: 'https://www.instagram.com/some.one/?hl=en', tiktok: ' @Some_One ', youtube: 'youtube.com/@some-one', twitch: 'someone' }), [{ site: 'tiktok', name: 'Some_One' }, { site: 'youtube', name: 'some-one' }, { site: 'twitch', name: 'someone' }, { site: 'instagram', name: 'some.one' }]);
  for (const [site, bad] of [['tiktok', 'https://evil.com/@me'], ['tiktok', 'javascript:alert(1)'], ['youtube', 'https://youtube.com/watch?v=abc'], ['youtube', 'https://youtube.com.evil.com/@me'], ['twitch', 'a b c'], ['instagram', 'me@example.com'], ['instagram', 'https://instagram.com/p/123'], ['tiktok', 'fuck_you'], ['twitch', '"><script>']] as const)
    await assert.rejects(show(me, { [site]: bad }), no(site), bad);
  assert.equal((await links()).length, 4, 'a bad one changes nothing'); for (const l of await links()) assert.equal(new URL(linkTo(l)).protocol, 'https:');
  assert.equal(readName('tiktok', 'https://www.tiktok.com/@me.too?lang=en'), 'me.too'); assert.equal(readName('twitch', 'https://www.twitch.tv/videos/123'), null);
  await show(me, { tiktok: 'other' }); assert.deepEqual(await links(), [{ site: 'tiktok', name: 'other' }]); assert.deepEqual((await ownerRoom(d.q)).people.find(p => p.id === me.id)!.links, [{ site: 'tiktok', name: 'other' }]);
  await dropLinks(d.q, me.id); assert.deepEqual(await links(), []);
  await d.tx(q => closeAccount(q, g, me.id, true)); assert.equal(await playerPage(d.q, me.name), null, 'a closed account has no page');
});

// Stands in for LiveKit: it remembers which rooms are open, and can be told to fail.
async function pretendLiveKit() {
  const rooms = new Set<string>(), state = { down: false }, left: string[] = [];
  const s = createServer((req, res) => {
    let body = ''; req.on('data', c => { body += c; }); req.on('end', () => {
      res.setHeader('content-type', 'application/json');
      if (state.down) { res.statusCode = 503; res.end('{"code":"unavailable","msg":"down"}'); return; }
      const what = req.url!.split('/').pop(), b = JSON.parse(body || '{}');
      if (what === 'CreateRoom') { rooms.add(b.name); res.end(JSON.stringify({ name: b.name })); }
      else if (what === 'DeleteRoom') { rooms.delete(b.room); res.end('{}'); }
      else if (what === 'RemoveParticipant') { left.push(b.identity); res.end('{}'); }
      else res.end(JSON.stringify({ rooms: [...rooms].map(name => ({ name })) }));
    });
  });
  await new Promise<void>(ok => s.listen(0, '127.0.0.1', ok));
  Object.assign(process.env, { LIVEKIT_URL: `ws://127.0.0.1:${(s.address() as { port: number }).port}`, LIVEKIT_API_KEY: 'test-key', LIVEKIT_API_SECRET: 'a test secret that is long enough to sign with' });
  return { rooms, state, left, stop: () => { for (const k of ['LIVEKIT_URL', 'LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET']) delete process.env[k]; s.closeAllConnections(); return new Promise(ok => s.close(ok)); } };
}
const inside = (token: string) => JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());

test('live on GhostCup itself: who may send, who may watch, and when it ends', async () => {
  const me = await account(), g = await ghost(), fan = await account(); await group(2, 1, [me, g]); const id = (await playOf(d, me)).match!.id, side = (await d.q<Match>('select * from matches where id = $1', [id]))[0].a === me.id ? 'a' : 'b';
  const shows = async () => (await watch(d, null)).shows.filter(s => s.match === id);
  assert.equal(canAir(), false); assert.equal((await playOf(d, me)).air, false); await assert.rejects(startAir(d, id, me), no('off')); assert.equal((await shows()).length, 0, 'without keys nothing changes');
  const kit = await pretendLiveKit();
  try {
    assert.equal((await playOf(d, me)).air, true); await assert.rejects(startAir(d, id, g), no('guest')); await assert.rejects(startAir(d, id, fan), no('gone')); await assert.rejects(seatAt(d.q, id, fan), no('over'));
    const out = await startAir(d, id, me), can = inside(out.token).video; assert.equal(out.url, process.env.LIVEKIT_URL); assert.equal(can.canSubscribe, false); assert.equal(can.canPublishData, false); assert.deepEqual(can.canPublishSources, ['screen_share', 'screen_share_audio', 'microphone']); assert.ok([...kit.rooms].some(r => r === can.room && r.includes(id)));
    const [s] = await shows(); assert.deepEqual([s.live, s.stream.site, s.from, s.both], [true, 'ghostcup', side, false]); assert.equal((await playerPage(d.q, me.name))!.live, true);
    const seat = inside((await seatAt(d.q, id, null)).token); assert.deepEqual([seat.video.canPublish, seat.video.canPublishData, seat.video.canSubscribe, seat.video.room], [false, false, true, can.room]); assert.ok(seat.exp - seat.nbf <= 301, 'a pass is short'); assert.notEqual(inside((await seatAt(d.q, id, fan)).token).sub, seat.sub);
    assert.ok(!JSON.stringify(seat).includes(me.name) && !JSON.stringify(inside(out.token)).includes(me.name), 'no names leave GhostCup');
    await assert.rejects(seatAt(d.q, id, g), no('playing')); await assert.rejects(seatAt(d.q, id, me), no('playing'));
    // their browser goes quiet: off the Watch page, and the room is closed by the next one who comes by
    jump(QUIET - 5 * SECOND); assert.deepEqual(await keepAir(d, id, me), { on: true }); jump(QUIET - 5 * SECOND); assert.equal((await shows()).length, 1); jump(10 * SECOND); assert.equal((await shows()).length, 0); await assert.rejects(seatAt(d.q, id, fan), no('over')); assert.equal((await playerPage(d.q, me.name))!.live, false);
    kit.rooms.add('production-somebody-else'); await tidyAir(d.q); assert.deepEqual([...kit.rooms], ['production-somebody-else'], 'it only closes its own rooms');
    // stopping, the owner taking it down, and LiveKit being away
    await startAir(d, id, me); await stopAir(d, id, me); assert.equal((await shows()).length, 0); assert.equal(kit.rooms.size, 1);
    await startAir(d, id, me); await d.q('update matches set stream_a = null, stream_b = null where id = $1', [id]); assert.deepEqual(await keepAir(d, id, me), { on: false }); assert.equal(kit.rooms.size, 1);
    kit.state.down = true; await assert.rejects(startAir(d, id, me), no('air')); assert.equal((await shows()).length, 0); kit.state.down = false;
    // the match is over
    await startAir(d, id, me); await scores(id); await answer(id, me.id, 'won'); await answer(id, g.id, 'lost'); assert.equal((await shows()).length, 0); await assert.rejects(seatAt(d.q, id, fan), no('over')); assert.deepEqual(await keepAir(d, id, me), { on: false }); await stopAir(d, id, me); assert.equal(kit.rooms.size, 1);
    // a friend match has no clock of its own, so a stream there stops by itself
    const invite = await d.tx(q => challenge(q, me.id, 0)) as unknown as { invite: string } | string, code = typeof invite === 'string' ? invite : invite.invite; await d.tx(q => accept(q, code, g.id, false)); const f = (await d.q<Match>('select * from matches where invite = $1', [code]))[0];
    await startAir(d, f.id, me); for (let t = 0; t < LONGEST - MINUTE; t += MINUTE) { jump(MINUTE); await d.q('update airs set at = $1 where match_id = $2', [now(), f.id]); } assert.deepEqual(await keepAir(d, f.id, me), { on: true }); jump(MINUTE); assert.deepEqual(await keepAir(d, f.id, me), { on: false }); assert.equal(kit.rooms.size, 1);
    await d.tx(q => quit(q, f.id, me.id));
    // both of them live: one room, one show, and one can stop without ending it for the other
    const x = await account(), y = await account(); await group(1, 1, [x, y]); const both = (await playOf(d, x)).match!.id, seen = async () => (await watch(d, null)).shows.filter(z => z.match === both);
    await startAir(d, both, x); await startAir(d, both, y); assert.equal(kit.rooms.size, 2); assert.deepEqual((await seen()).map(z => z.both), [true]); await stopAir(d, both, x); assert.equal(kit.rooms.size, 2); assert.deepEqual((await seen()).map(z => z.both), [false]); assert.equal(kit.left.length, 1);
    await stopAir(d, both, y); assert.equal(kit.rooms.size, 1); assert.equal((await seen()).length, 0);
  } finally { await kit.stop(); }
});

test('talking next to a match: accounts write, everybody reads, and the players keep it clean', async () => {
  const me = await account(), g = await ghost(), fan = await account(), rude = await account(), boss = { ...(await account()), owner: true }; await group(3, 1, [me, g]); const id = (await playOf(d, me)).match!.id, texts = async (w: Who | null = null) => (await linesOf(d.q, id, w)).lines.map(l => l.text);
  await assert.rejects(say(d.q, id, fan, 'hello'), no('closed')); assert.equal((await linesOf(d.q, id, null)).open, false);
  await goLive(d.tx, id, me, 'twitch.tv/some_ghost'); assert.equal((await linesOf(d.q, id, null)).open, true);
  await assert.rejects(say(d.q, id, g, 'hello'), no('guest')); for (const bad of ['', '   ', '\u200b\u202e', null]) await assert.rejects(say(d.q, id, fan, bad), no('empty')); await assert.rejects(say(d.q, id, fan, 'a'.repeat(LONGEST_LINE + 1)), no('long'));
  for (const bad of ['go to https://evil.com', 'free coins at evil.com', 'www.evil', 't.me/evil', 'chat wa.me/234800', 'EVIL.NG now']) await assert.rejects(say(d.q, id, fan, bad), no('link'), bad);
  await say(d.q, id, fan, '  what   a goal\n\n\u202e!  '); await say(d.q, id, me, 'thank you 👨‍👩‍👧 3.5 to 1. Done'); await say(d.q, id, rude, '<b>rude</b>'); assert.deepEqual(await texts(), ['what a goal !', 'thank you 👨‍👩‍👧 3.5 to 1. Done', '<b>rude</b>']);
  const l = (await linesOf(d.q, id, fan)).lines; assert.deepEqual(l.map(x => x.remove), [true, false, false]); assert.ok(l[1].side && !l[0].side); assert.deepEqual((await linesOf(d.q, id, me)).lines.map(x => x.remove), [true, true, true]); assert.deepEqual((await linesOf(d.q, id, null)).lines.map(x => x.remove), [false, false, false]);
  await assert.rejects(unsay(d.q, id, fan, l[2].id), no('gone')); await assert.rejects(unsay(d.q, id, fan, 'all'), no('line')); await unsay(d.q, id, me, l[2].id); await unsay(d.q, id, fan, l[0].id); assert.equal((await texts()).length, 1); await unsay(d.q, id, boss, l[1].id); assert.equal((await texts()).length, 0);
  await say(d.q, id, rude, 'me again'); await d.tx(q => closeAccount(q, g, rude.id, true)); assert.deepEqual(await texts(), [], 'a closed account goes quiet');
  await say(d.q, id, fan, 'still here'); await goLive(d.tx, id, me, null); await assert.rejects(say(d.q, id, fan, 'late'), no('closed')); assert.deepEqual(await texts(), ['still here']);
  jump(8 * DAY); await watch(d, null); assert.deepEqual(await texts(), [], 'gone after a week');
});

test('gifts: their own coins, from a viewer to a player, and never into a cup', async () => {
  const me = await account(), star = await account(), fan = await ghost(), give = (who: Who, to: string, n: unknown) => d.tx(q => giftPlayer(q, to, who, n)), left = () => balance(d.q, toSend(me.id));
  await assert.rejects(give(me, star.name, 10), no('broke'), 'free coins buy no gifts'); await d.tx(q => testCoins(q, me.id)); assert.equal(await left(), 1000);
  await give(me, star.name.toUpperCase(), 100); assert.equal(await left(), 900); assert.equal(await balance(d.q, earned(star.id)), 100); assert.deepEqual((await playerPage(d.q, star.name))!.gifts, { open: true, got: 100 }); assert.deepEqual((await wallet(d.q, star)).gifts, { send: 0, earned: 100, test: true });
  assert.equal(await money(me.id), 0); assert.equal(await money(star.id), 0, 'the coins people win never mix with gifts');
  await assert.rejects(give(fan, star.name, 10), no('guest')); await assert.rejects(give(me, fan.name, 10), no('theirs')); await assert.rejects(give(me, me.name, 10), no('self')); await assert.rejects(give(me, 'Nobody At All', 10), no('gone')); await assert.rejects(give(me, 'Quiet Storm', 10), no('gone'), 'a practice ghost is nobody');
  for (const bad of [0, -100, 11, 1000, 10.5, '100', 'lots', null, undefined, [10]]) await assert.rejects(give(me, star.name, bad), no('coins'));
  const rush = await Promise.allSettled([1, 2, 3].map(() => give(me, star.name, 500))); assert.equal(rush.filter(r => r.status === 'fulfilled').length, 1); assert.equal(await left(), 400);
  // nobody pays somebody they are playing
  const a = await account(), b = await account(), id = await group(3, 1, [a, b]); for (const p of [a, b]) await d.tx(q => testCoins(q, p.id)); await assert.rejects(give(a, b.name, 50), no('playing')); await playOut(id, a.id); await give(a, b.name, 50);
  const { invite } = await d.tx(q => challenge(q, a.id, 0)); await d.tx(q => accept(q, invite, b.id, false)); await assert.rejects(give(b, a.name, 50), no('playing'));
  // shut on the live site until people can pay
  const env = process.env as Record<string, string>, was = env.NODE_ENV; env.NODE_ENV = 'production';
  try { await assert.rejects(give(me, star.name, 10), no('off')); await assert.rejects(d.tx(q => testCoins(q, me.id)), no('off')); assert.equal((await wallet(d.q, me)).gifts, null); assert.equal((await watch(d, me)).gifts, false); assert.equal((await playerPage(d.q, star.name))!.gifts.open, false); } finally { if (was === undefined) delete env.NODE_ENV; else env.NODE_ENV = was; }
});

test('gifts next to a live match: to one side, and everybody reads it', async () => {
  const a = await account(), b = await account(), fan = await account(), { invite } = await d.tx(q => challenge(q, a.id, 1)); await d.tx(q => accept(q, invite, b.id, false));
  const id = (await playOf(d, a)).match!.id, give = (who: Who, side: unknown, n: unknown) => d.tx(q => giftSide(q, id, who, side, n));
  await d.tx(q => testCoins(q, fan.id)); await assert.rejects(give(fan, 'a', 50), no('closed')); await goLive(d.tx, id, a, 'https://www.twitch.tv/somebody');
  await give(fan, 'b', 50); await say(d.q, id, fan, 'well played'); await give(fan, 'a', 100); await assert.rejects(give(fan, 'c', 50), no('side')); await assert.rejects(give(a, 'b', 50), no('playing'));
  const l = (await linesOf(d.q, id, null)).lines; assert.deepEqual(l.map(x => x.gift?.coins ?? x.text), [50, 'well played', 100]); assert.deepEqual(l[0].gift, { coins: 50, to: b.name }); assert.equal(l[0].name, fan.name);
  assert.equal((await playOf(d, a)).match!.gifts, 100); assert.equal((await playOf(d, b)).match!.gifts, 50); assert.equal(await balance(d.q, earned(b.id)), 50);
  await answer(id, a.id, 'won'); await answer(id, b.id, 'lost'); await assert.rejects(give(fan, 'a', 50), no('closed'));
});

test('any other game: friends type its name', async () => {
  const a = await ghost(), b = await ghost(), ask = (title: unknown, game = OTHER) => d.tx(q => call(q, a.id, game, undefined, TAG, title));
  for (const bad of ['', 'x', undefined, 'play.com', 'fuck this', '<b>Chess</b>', 'a'.repeat(40)]) await assert.rejects(ask(bad), no('game'));
  const { invite } = await ask('  Chess   .com '.replace(' .com', '')); assert.equal((await inviteOf(d.q, invite, b)).title, 'Chess'); await assert.rejects(d.tx(q => accept(q, invite, a.id, true)), no('practice'));
  await d.tx(q => accept(q, invite, b.id, false)); const m = (await playOf(d, b)).match!; assert.deepEqual([m.game, m.title], [OTHER, 'Chess']); assert.equal(gameName(m.game, m.title), 'Chess');
  await answer(m.id, a.id, 'won'); await answer(m.id, b.id, 'lost'); assert.equal((await playOf(d, a)).last!.end, 'won'); assert.equal((await ranks(d.q, -1, a)).me, null, 'only cups count for the leaderboard');
  const mine = (await playerPage(d.q, a.name))!; assert.deepEqual([mine.won, mine.drawn, mine.lost, mine.place, mine.others], [1, 0, 0, null, [{ title: 'Chess', won: 1, drawn: 0, lost: 0 }]]); assert.deepEqual([mine.matches[0].title, mine.matches[0].kind, mine.matches[0].end], ['Chess', 'friend', 'won']);
  const { invite: two } = await ask('ignored', 2); assert.equal((await inviteOf(d.q, two, b)).title, null);
});

const team = async (name: string, size: number, game = 3, title?: string) => {
  const all = await Promise.all(Array.from({ length: size }, account)); await d.tx(q => makeTeam(q, all[0], { game, name, tag: TAG, title }));
  const t = (await teamsNow(d.q, all[0])).team!; for (const p of all.slice(1)) await d.tx(q => goIn(q, t.join, p, TAG)); return all;
};
const teamOf = async (who: Who) => (await teamsNow(d.q, who)).team!;

test('teams: one link brings everybody in', async () => {
  const cap = await account(), [x, y] = [await ghost(), await account()]; await d.tx(q => makeTeam(q, cap, { game: 3, name: 'Night Tigers', tag: 'Cap#1' })); let t = await teamOf(cap);
  await assert.rejects(d.tx(q => makeTeam(q, cap, { game: 3, name: 'Second Team', tag: TAG })), no('team')); await assert.rejects(d.tx(q => makeTeam(q, y, { game: 3, name: 'night tigers', tag: TAG })), no('name')); await assert.rejects(d.tx(q => makeTeam(q, y, { game: 3, name: 'No Tag', tag: '' })), no('tag')); await assert.rejects(d.tx(q => makeTeam(q, y, { game: 3, name: 'Nazi Team', tag: TAG })), no('name'));
  const door = await doorOf(d.q, t.join, null); assert.deepEqual([door.kind, door.team, door.size, door.open, door.yours], ['join', 'Night Tigers', 1, true, null]); assert.ok(!JSON.stringify(door).includes('Cap#1'), 'in-game names stay inside the team');
  await d.tx(q => goIn(q, t.join, x, 'X#1')); await d.tx(q => goIn(q, t.join, x, 'X#1')); await assert.rejects(d.tx(q => goIn(q, t.join, y, '')), no('tag')); t = await teamOf(x);
  assert.deepEqual([t.size, t.captain, t.dare, t.mates.map(m => [m.name, m.captain, m.you])], [2, false, null, [[cap.name, true, false], [x.name, false, true]]]);
  const full = await Promise.allSettled((await Promise.all(Array.from({ length: 6 }, account))).map(p => d.tx(q => goIn(q, t.join, p, TAG)))); assert.equal(full.filter(r => r.status === 'fulfilled').length, TEAM - 2); assert.equal((await teamOf(cap)).size, TEAM); assert.equal((await doorOf(d.q, t.join, y)).open, false);
  await assert.rejects(d.tx(q => leaveTeam(q, x.id, cap.name)), no('captain')); await assert.rejects(d.tx(q => leaveTeam(q, cap.id, y.name)), no('gone')); await assert.rejects(d.tx(q => setAgainst(q, x.id, 2)), no('captain'));
  await d.tx(q => leaveTeam(q, cap.id)); assert.ok((await teamOf(x)).captain, 'whoever was there longest takes over'); const outName = (await teamOf(x)).mates[1].name; const oldLink = (await teamOf(x)).join; await d.tx(q => leaveTeam(q, x.id, outName)); assert.equal((await teamOf(x)).size, TEAM - 2); await assert.rejects(doorOf(d.q, oldLink, null), no('gone'), 'the old team link stops working');
  await assert.rejects(doorOf(d.q, 'NOPE12345', null), no('gone')); const solo1 = await account(); await d.tx(q => makeTeam(q, solo1, { game: 0, name: 'Just One', tag: TAG })); const j = (await teamOf(solo1)).join; await d.tx(q => leaveTeam(q, solo1.id)); await assert.rejects(doorOf(d.q, j, null), no('gone'), 'an empty team is closed'); await d.tx(q => makeTeam(q, solo1, { game: 0, name: 'Just One', tag: TAG }));
});

test('teams: 1v2 from a link, and the captains answer', async () => {
  const one = await team('Lone Wolf', 1), two = await team('Two Of Us', 2), [a] = one, [b, mate] = two; const dare = (await teamOf(a)).dare!;
  await assert.rejects(d.tx(q => goIn(q, dare, b, '')), no('size')); await d.tx(q => setAgainst(q, a.id, 2)); await assert.rejects(d.tx(q => setAgainst(q, a.id, 9)), no('size')); await assert.rejects(d.tx(q => goIn(q, dare, mate, '')), no('captain')); await assert.rejects(d.tx(q => goIn(q, dare, a, '')), no('self')); const alone = await account(); await assert.rejects(d.tx(q => goIn(q, dare, alone, '')), no('alone'));
  const c = await cup(4, 1); await d.tx(q => enter(q, c, mate.id)); await assert.rejects(d.tx(q => goIn(q, dare, b, '')), no('busy')); await d.tx(q => leave(q, c, mate.id));
  await d.tx(q => goIn(q, dare, b, '')); const m = (await playOf(d, mate)).match!, n = (await playOf(d, a)).match!; assert.equal(m.id, n.id); assert.deepEqual([m.teams!.mine.name, m.teams!.theirs.name, m.teams!.mine.mates.length, m.teams!.theirs.mates.length, m.teams!.captain, n.teams!.captain], ['Two Of Us', 'Lone Wolf', 2, 1, false, true]); assert.equal(m.them!.name, 'Lone Wolf'); assert.equal(m.teams!.theirs.mates[0].tag, TAG);
  await assert.rejects(answer(m.id, mate.id, 'won'), no('gone')); await assert.rejects(d.tx(q => quit(q, m.id, mate.id)), no('gone')); await assert.rejects(d.tx(q => enter(q, c, mate.id)), no('busy')); await assert.rejects(d.tx(q => leaveTeam(q, b.id)), no('busy'));
  await goLive(d.tx, m.id, b, 'https://www.twitch.tv/somebody'); const show = (await watch(d, null)).shows.find(s => s.match === m.id)!; assert.deepEqual([show.teams, show.a.name, show.b.name], [[2, 1], 'Two Of Us', 'Lone Wolf']); assert.ok(!JSON.stringify(show).includes(b.name));
  await say(d.q, m.id, mate, 'we are live'); assert.equal((await linesOf(d.q, m.id, null)).lines[0].side, 'a'); const viewer = await account(); await d.tx(q => testCoins(q, viewer.id)); await d.tx(q => giftSide(q, m.id, viewer, 'a', 50)); assert.equal(await balance(d.q, earned(b.id)), 50, 'a gift to a team goes to its captain'); await assert.rejects(d.tx(q => giftSide(q, m.id, mate, 'b', 50)), no('playing'));
  await answer(m.id, a.id, 'lost'); await answer(m.id, b.id, 'won'); const end = (await playOf(d, mate)).last!; assert.equal(end.end, 'won'); assert.equal(end.teams!.theirs.mates[0].tag, null, 'in-game names are gone when it is over'); assert.equal((await playOf(d, a)).last!.end, 'lost'); const t = await teamOf(b); assert.deepEqual([t.won, t.lost], [1, 0]);
});

test('a profile counts every match two sides agreed on, and the games they were', async () => {
  const me = await account(), b = await account(), page = async (n = me.name) => (await playerPage(d.q, n))!;
  const friend = async (game: number, mine: string, theirs: string, title?: string) => { const { invite } = await d.tx(q => call(q, me.id, game, undefined, TAG, title)); await d.tx(q => accept(q, invite, b.id, false)); const m = (await playOf(d, me)).match!; await answer(m.id, me.id, mine); await answer(m.id, b.id, theirs); jump(MINUTE); };
  await friend(0, 'draw', 'draw'); await friend(0, 'won', 'lost'); await friend(2, 'lost', 'won'); await friend(1, 'won', 'won'); await friend(OTHER, 'won', 'lost', 'Chess'); await friend(OTHER, 'draw', 'draw', 'CHESS');
  const v = await page(); assert.deepEqual([v.won, v.drawn, v.lost], [2, 2, 1], 'the one they disagreed on is nobody\'s'); assert.deepEqual(v.games[0], { won: 1, drawn: 1, lost: 0 }); assert.deepEqual(v.games[1], { won: 0, drawn: 0, lost: 0 });
  assert.equal(v.others.length, 1); assert.deepEqual([v.others[0].title.toLowerCase(), v.others[0].won, v.others[0].drawn], ['chess', 1, 1]); assert.deepEqual(v.of, { cup: 0, friend: 5, team: 0 }); assert.equal(v.place, null);
  assert.deepEqual(v.matches.map(m => m.end), ['drawn', 'won', 'lost', 'won', 'drawn']); const t = await page(b.name); assert.deepEqual([t.won, t.drawn, t.lost], [1, 2, 2]);
  const us = await team('Profile Pair', 2), them = await team('Profile Solo', 1), dare = (await teamOf(them[0])).dare!; await d.tx(q => setAgainst(q, them[0].id, 2)); await d.tx(q => goIn(q, dare, us[0], '')); const m = (await playOf(d, us[0])).match!;
  await answer(m.id, us[0].id, 'won'); await answer(m.id, them[0].id, 'lost'); const mate = await page(us[1].name), solo = await page(them[0].name);
  assert.deepEqual([mate.won, mate.of.team, mate.matches[0].kind, mate.matches[0].sizes, mate.matches[0].them.name], [1, 1, 'team', [2, 1], 'Profile Solo'], 'a win is for the whole team'); assert.deepEqual([solo.lost, solo.matches[0].sizes, solo.matches[0].them.name], [1, [1, 2], 'Profile Pair']);
});

test('teams: looking for each other, 2v2 and 4v4', async () => {
  const four = await team('Four One', 4), other = await team('Four Two', 4), small = await team('Small Pair', 2), chess = await team('Chess Pair', 2, OTHER, 'Chess'), go = (w: Who, on = true) => d.tx(q => look(q, w.id, on)), on = async (w: Who) => (await playOf(d, w)).match;
  await go(four[0]); await go(small[0]); await go(chess[0]); assert.ok((await teamOf(four[1])).looking); assert.equal(await on(small[0]), null, 'four is not two, and chess is not COD'); await assert.rejects(go(four[1]), no('captain'));
  const seen = (await teamsNow(d.q, other[0])).rivals.map(r => [r.name, r.fits]); assert.deepEqual(seen, [['Four One', true], ['Small Pair', false]]); assert.equal((await teamsNow(d.q, await ghost())).rivals.length, 3);
  await go(other[0]); for (const p of [...four, ...other]) { const m = (await on(p))!; assert.equal(m.teams!.mine.mates.length + m.teams!.theirs.mates.length, 8); } assert.ok(!(await teamOf(four[0])).looking);
  await go(four[0]); const m = (await on(four[0]))!; await d.tx(q => quit(q, m.id, four[0].id)); assert.equal(await on(other[3]), null); await go(small[0], false); assert.equal((await teamsNow(d.q, other[0])).rivals.length, 0);
  const pair = await team('Third Pair', 2); await go(small[0]); const [mineId] = await d.q<{ id: string }>("select id from teams where name = 'Small Pair'"); await assert.rejects(d.tx(q => pickRival(q, small[0].id, mineId.id)), no('taken')); const r = (await teamsNow(d.q, pair[0])).rivals.find(x => x.name === 'Small Pair')!; await d.tx(q => pickRival(q, pair[0].id, r.id)); assert.ok(await on(small[1]));
  jump(76 * SECOND); const late = await team('Chess Two', 2, OTHER, 'CHESS'); assert.equal((await teamsNow(d.q, late[0])).rivals.length, 0, 'a captain who closed the page is not looking any more'); await go(late[0]); await go(chess[0]); const c = (await on(late[1]))!; assert.equal(c.game, OTHER); assert.equal(c.title!.toLowerCase(), 'chess');
  // the owner closes a captain's account: the match stops, and the next one takes over
  await d.tx(q => removeFromTeam(q, late[0].id)); assert.equal(await on(chess[0]), null); assert.ok((await teamOf(late[1])).captain);
});

test('a suspended account opens again by itself, and a banned one does not', async () => {
  const boss = await account(), f = form(), { token } = await signUp(d.tx, f), p = (await whoIs(d.q, token))!;
  await d.tx(q => closeAccount(q, boss, p.id, true, 7)); assert.equal(await whoIs(d.q, token), null, 'signed out at once');
  await assert.rejects(logIn(d.q, f), (e: Error) => /^This account is suspended until \d+ \w+\.$/.test(e.message)); assert.ok(await shutFor(f.email));
  jump(7 * DAY + MINUTE); assert.equal((await whoIs(d.q, await logIn(d.q, f)))!.id, p.id); assert.equal(await shutFor(f.email), null);
  await d.tx(q => closeAccount(q, boss, p.id, true)); jump(60 * DAY); await assert.rejects(logIn(d.q, f), (e: Error) => e.message === 'This account is banned.');
});

test('Tonight is never in the past, and Friday and Saturday are the next ones', () => {
  for (let h = 0; h < 24 * 8; h++) { const at = new Date(Date.UTC(2026, 11, 14, h)); const [t, f, s] = [0, 1, 2].map(x => startOf(x, at)); assert.ok(t.getTime() - at.getTime() >= HOUR && t.getTime() - at.getTime() <= DAY + HOUR); assert.equal(f.getUTCDay(), 5); assert.equal(s.getUTCDay(), 6); for (const x of [f, s]) assert.ok(x > at && x.getTime() - at.getTime() <= 8 * DAY); }
});

test('after all of that, every coin is still accounted for', async () => {
  const { money: m } = await ownerRoom(d.q); assert.equal(m.off, 0); assert.equal(m.made, m.fees + m.cups + m.players + m.gifts + m.bank);
  const [bad] = await d.q<{ n: number }>("select count(*)::int as n from (select account from lines where account <> 'mint' group by account having sum(amount) < 0) x"); assert.equal(bad.n, 0, 'nobody is below zero');
});

test('a rush: forty people, three places, one cup, all at once', async () => {
  const id = await cup(3, 2), seated = await Promise.all(Array.from({ length: PLACES - 3 }, ghost)); for (const g of seated) await d.tx(q => enter(q, id, g.id));
  const crowd = await Promise.all(Array.from({ length: 40 }, ghost)), got = await Promise.allSettled(crowd.map(g => d.tx(q => enter(q, id, g.id))));
  assert.equal(got.filter(r => r.status === 'fulfilled').length, 3); got.forEach(r => r.status === 'rejected' && no('full')(r.reason));
  await starts(id); await Promise.all([1, 2, 3].map(() => d.tx(q => refresh(q, id)))); assert.equal((await d.q('select count(*)::int as n from matches where cup_id = $1', [id]))[0].n, 31, 'and only one draw');
  // everybody answers together
  const ready = await d.q<Match>("select * from matches where cup_id = $1 and status = 'ready'", [id]);
  const said = await Promise.allSettled(ready.flatMap(m => [answer(m.id, m.a!, 'won'), answer(m.id, m.b!, 'lost'), answer(m.id, m.a!, 'won')])); assert.equal(said.filter(r => r.status === 'fulfilled').length, ready.length * 2, 'one answer each');
  assert.equal((await d.q('select count(*)::int as n from matches where id = any($1) and winner = a', [ready.map(m => m.id)]))[0].n, ready.length);
  assert.equal((await ownerRoom(d.q)).money.off, 0);
});

test('a school asks GhostCup to run its cup, and only the owner sees it', async () => {
  const good = { who: '  Unilag   Gaming Club ', game: 'eFootball', size: 1, day: '', budget: 0, name: 'Ada', reach: '+234 801 234 5678' };
  await d.tx(q => askHost(q, good));
  // what is wrong is said in words, and nothing is kept
  const today = now().toISOString().slice(0, 10);   // the tests move the clock, so today is the server's today
  for (const bad of [{ ...good, who: 'x' }, { ...good, game: '' }, { ...good, size: 9 }, { ...good, size: '' }, { ...good, budget: -1 }, { ...good, reach: 'call me' }, { ...good, name: '' }, { ...good, day: '2001-01-01' }, { ...good, day: 'soon' }])
    await assert.rejects(d.tx(q => askHost(q, bad)), { code: 'host' });
  await d.tx(q => askHost(q, { ...good, day: today, reach: 'events@school.edu.ng' }));
  // a robot fills in the box nobody sees: it hears all went well, and nothing is kept
  await d.tx(q => askHost(q, { ...good, who: 'Spam Bot', site: 'http://spam.example' }));
  const mine = (await ownerRoom(d.q)).hosts;
  assert.deepEqual(mine.map(h => h.who), ['Unilag Gaming Club', 'Unilag Gaming Club']);
  assert.deepEqual(mine.map(h => h.day), [today, null]);
  assert.ok(reachable('08012345678') && reachable('a@b.co') && !reachable('12345') && !reachable('hello there'));
  // answered ones go to the bottom, and can come back
  await d.tx(q => doneHost(q, mine[0].id, true));
  const after = (await ownerRoom(d.q)).hosts; assert.deepEqual(after.map(h => [h.id, h.done]), [[mine[1].id, false], [mine[0].id, true]]);
  await d.tx(q => doneHost(q, mine[0].id, false)); assert.ok(!(await ownerRoom(d.q)).hosts.some(h => h.done));
});

test('an event in plain words: Lagos time, the prize, and what it costs, for search engines and shared links', async () => {
  const e = { game: 0, title: null, device: 1, size: 1, places: 32, startsAt: '2027-01-30T18:00:00.000Z', status: 'open', prize: 50000, gift: null, fee: 0 }, name = `${gameName(0)} on phones`;
  assert.equal(inWords(e), `${name}, 1v1, up to 32 players. Starts Saturday 30 January 2027 at 7 pm, Lagos time. The winner gets 50,000 coins. Free to enter.`);
  assert.equal(inWords({ ...e, startsAt: '2027-01-30T23:30:00.000Z', size: 2, gift: 'A gold mask', prize: 0, fee: 1000 }), `${name}, 2v2, up to 32 players. Starts Sunday 31 January 2027 at 12:30 am, Lagos time. Each winner gets A gold mask. It costs 1,000 coins to enter.`);
  assert.match(inWords({ ...e, status: 'playing' }), /On now, since Saturday 30 January 2027 at 7 pm/); assert.match(inWords({ ...e, status: 'won' }), /Played on Saturday 30 January 2027\. The winner got 50,000 coins\.$/); assert.match(inWords({ ...e, status: 'off' }), /called off\.$/);
  const all = await eventsListed(d.q); assert.ok(all.every(x => x.event && x.status !== 'off' && !x.practice && !x.yours));
});
