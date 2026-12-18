// Run with: npm test. It uses a throwaway database in memory, or a real Postgres when DATABASE_URL is set.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { ENTRY, FEE, PLACES, POT, PRIZE, PROOF_FROM, START } from '../lib/data.ts';
import { readLink } from '../lib/stream.ts';
import { DAY, HOUR, MINUTE, SECOND, jump, now } from '../server/clock.ts';
import { FINAL, enter, fill, leave, openCups, refresh, skip, startOf, type Match } from '../server/cups.ts';
import { db, shut, type Db } from '../server/db.ts';
import { accept, challenge, claim, goLive, prove, quit, rule, setTime } from '../server/matches.ts';
import { balance, cup as pot, move, player as purse, topUp } from '../server/money.ts';
import { goodName, guest, inside, signIn, whoIs, type Who } from '../server/players.ts';
import { cupsNow, inviteOf, ownerRoom, playOf, ranks, unmask, wallet, watch } from '../server/views.ts';

let d: Db;
before(async () => { process.env.PGLITE_DIR = 'memory'; d = await db(); });
after(shut);

const LOOK = '0-1-0-0-0-7', PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]);
const ghost = async (): Promise<Who> => { const id = await d.tx(q => guest(q, { name: '', look: LOOK, adult: true, terms: true })); return (await whoIs(d.q, await signIn(d.q, id)))!; };
const google = async () => { const g = await ghost(); await d.q("update players set kind = 'google' where id = $1", [g.id]); return { ...g, kind: 'google' as const }; };
const cup = async (game: number, day = 0) => { await d.tx(openCups); return (await d.q<{ id: string }>("select id from cups where status = 'open' and game = $1 and day = $2", [game, day]))[0].id; };
// a cup with no practice ghosts in it yet
const bare = async (game: number, day = 2) => { const id = await cup(game, day); await d.q('delete from seats where cup_id = $1', [id]); return id; };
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
  const g = await ghost(); assert.equal(await money(g.id), START);
  assert.equal(await move(d.q, `start:${g.id}`, 'again', null, [['mint', -START], [purse(g.id), START]]), false, 'the same reason never pays twice');
  assert.equal(await money(g.id), START);
  await assert.rejects(d.q('update lines set amount = 1 where account = $1', [purse(g.id)]), /cannot be changed/);
  await assert.rejects(d.q('delete from transfers'), /cannot be changed/);
  await assert.rejects(d.tx(async q => { const [t] = await q("insert into transfers (key, what, at) values ('bad', 'bad', now()) returning id"); await q('insert into lines (transfer_id, account, amount) values ($1, $2, 500)', [t.id, purse(g.id)]); }), /does not balance/);
  assert.equal(await money(g.id), START);
});

test('a whole cup: enter, the draw, five rounds and the prize', async () => {
  const me = await ghost(), id = await cup(0), house = await balance(d.q, 'house');
  await d.tx(q => enter(q, id, me.id)); assert.equal(await money(me.id), START - ENTRY);
  assert.equal((await playOf(d, me)).cup!.status, 'open');
  await d.tx(q => fill(q, id, me.id));
  const all = await d.q<Match>('select * from matches where cup_id = $1', [id]);
  assert.equal(all.length, PLACES - 1); assert.deepEqual([0, 1, 2, 3, 4].map(r => all.filter(m => m.round === r).length), [4, 8, 4, 2, 1]);
  assert.equal(await balance(d.q, pot(id)), POT, 'practice ghosts pay in too');
  const first = (await playOf(d, me)).match!; assert.ok(first.them!.practice); assert.equal(first.status, 'ready');
  let end; for (let i = first.round; i <= FINAL; i++) { end = await win(me); assert.equal(end.end, 'won'); assert.equal(end.round, i); }
  assert.ok(end!.final); assert.equal(await money(me.id), START - ENTRY + PRIZE); assert.equal(await balance(d.q, pot(id)), 0);
  assert.equal(await balance(d.q, 'house') - house, POT * FEE);
  const r = await ranks(d.q, 0, me); assert.equal(r.me!.won, 5 - first.round); assert.equal(r.me!.lost, 0);
  await d.tx(q => refresh(q, id)); assert.equal(await money(me.id), START - ENTRY + PRIZE, 'the prize is paid once');
  assert.equal((await playOf(d, me)).cup, null, 'free to enter another one');
});

test('losing puts you out and the cup plays on to a winner', async () => {
  const me = await ghost(), id = await cup(1); await d.tx(q => enter(q, id, me.id)); await d.tx(q => fill(q, id, me.id));
  const m = (await playOf(d, me)).match!; await answer(m.id, me.id, 'lost'); soon();
  const p = await playOf(d, me); assert.equal(p.last!.end, 'lost'); assert.equal(p.cup, null);
  assert.equal((await d.q('select status from cups where id = $1', [id]))[0].status, 'won'); assert.equal(await money(me.id), START - ENTRY);
});

test('a draw is played again with a new code', async () => {
  const me = await ghost(), id = await cup(1, 1); await d.tx(q => enter(q, id, me.id)); await d.tx(q => fill(q, id, me.id));
  const m = (await playOf(d, me)).match!; await answer(m.id, me.id, 'draw'); soon();
  const n = (await playOf(d, me)).match!; assert.equal(n.id, m.id); assert.equal(n.again, 1); assert.equal(n.why, 'draw'); assert.notEqual(n.code, m.code); assert.equal(n.said, null);
});

test('from the quarter-finals on, no answer without a score screen', async () => {
  const me = await ghost(), id = await cup(2, 1); await d.tx(q => enter(q, id, me.id)); await d.tx(q => fill(q, id, me.id));
  while ((await playOf(d, me)).match!.round < PROOF_FROM) await win(me);
  const m = (await playOf(d, me)).match!; await assert.rejects(answer(m.id, me.id, 'won'), no('score'));
  await assert.rejects(d.tx(q => prove(q, m.id, me.id, 'score', { picture: Buffer.from('<script>alert(1)</script>') })), no('picture'));
  await d.tx(q => prove(q, m.id, me.id, 'score', { picture: PNG })); await answer(m.id, me.id, 'won'); soon();
  assert.equal((await playOf(d, me)).last!.end, 'won');
});

test('a dispute with a practice ghost goes to the practice referee', async () => {
  const me = await ghost(), id = await cup(3); await d.tx(q => enter(q, id, me.id)); await d.tx(q => fill(q, id, me.id));
  const m = (await playOf(d, me)).match!; await answer(m.id, me.id, 'won', 'disagree'); soon();
  assert.equal((await playOf(d, me)).match!.status, 'disputed');
  await assert.rejects(d.tx(q => prove(q, m.id, me.id, 'recording', { link: 'javascript:alert(1)' })), no('link'));
  await d.tx(q => prove(q, m.id, me.id, 'recording', { sample: true })); jump(5 * SECOND);
  const p = await playOf(d, me); assert.equal(p.last!.end, 'won'); assert.equal(p.last!.how, 'referee'); assert.equal(p.match!.round, m.round + 1);
});

test('only one person gets the last place, however many press at once', async () => {
  const id = await bare(0), early = await Promise.all(Array.from({ length: PLACES - 1 }, ghost)); for (const g of early) await d.tx(q => enter(q, id, g.id));
  const late = await Promise.all(Array.from({ length: 6 }, ghost)), got = await Promise.allSettled(late.map(g => d.tx(q => enter(q, id, g.id))));
  assert.equal(got.filter(r => r.status === 'fulfilled').length, 1);
  got.forEach(r => r.status === 'rejected' && no('full')(r.reason));
  const left = await Promise.all(late.map(g => money(g.id))); assert.equal(left.filter(n => n === START).length, 5, 'nobody who missed it has paid');
  assert.equal((await d.q('select status from cups where id = $1', [id]))[0].status, 'playing'); assert.equal(await balance(d.q, pot(id)), POT);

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
  const id = await bare(2), people = await Promise.all(Array.from({ length: PLACES }, ghost)); for (const g of people) await d.tx(q => enter(q, id, g.id));
  const ready = await d.q<Match>("select * from matches where cup_id = $1 and status = 'ready' order by round, slot", [id]), [m, n] = ready, who = (x: string | null) => people.find(p => p.id === x)!;
  jump(17 * MINUTE); await answer(m.id, m.a!, 'won'); jump(4 * MINUTE);
  assert.equal((await playOf(d, who(m.a))).last, null, 'the other one still gets five minutes after the first answer'); jump(2 * MINUTE);
  const p = (await playOf(d, who(m.a))).last!; assert.equal(p.end, 'won'); assert.equal(p.how, 'late');
  // by now nobody else had answered either, so the server settled all of those
  assert.equal((await d.q('select count(*)::int as n from matches where id = any($1) and status = $2', [ready.map(x => x.id), 'ready']))[0].n, 0);
  for (let go = 0; go < 40 && (await d.tx(q => refresh(q, id)))!.status !== 'won'; go++) jump(HOUR);
  assert.equal((await d.q('select status from cups where id = $1', [id]))[0].status, 'won', 'an empty cup still ends'); assert.equal(await balance(d.q, pot(id)), 0); assert.ok(n);

  const two = await bare(4), more = await Promise.all(Array.from({ length: PLACES }, ghost)); for (const g of more) await d.tx(q => enter(q, two, g.id));
  const [x] = await d.q<Match>("select * from matches where cup_id = $1 and status = 'ready' order by round, slot", [two]);
  for (let go = 0; go <= 2; go++) { await answer(x.id, x.a!, 'won'); await answer(x.id, x.b!, 'won'); jump(31 * MINUTE); await d.tx(q => refresh(q, two)); }
  const [done] = await d.q<Match>('select * from matches where id = $1', [x.id]); assert.equal(done.status, 'decided'); assert.equal(done.how, 'coin');
});

test('leaving gives the money back, until the cup is full', async () => {
  const me = await ghost(), id = await cup(4); await d.tx(q => enter(q, id, me.id));
  await assert.rejects(d.tx(q => enter(q, id, me.id)), no('busy'));
  await d.tx(q => leave(q, id, me.id)); assert.equal(await money(me.id), START); await assert.rejects(d.tx(q => leave(q, id, me.id)), no('gone'));
  await d.tx(q => enter(q, id, me.id)); assert.equal(await money(me.id), START - ENTRY, 'coming back costs the same again');
  await d.tx(q => fill(q, id, me.id)); await assert.rejects(d.tx(q => leave(q, id, me.id)), no('started'));
});

// takes everything a player has, so they have to ask for more
const broke = async (id: string) => { const all = await money(id); await d.tx(q => move(q, `test:${id}`, 'test', null, [[purse(id), -all], ['mint', all]])); };

test('two tabs cannot enter two cups or spend the same coins twice', async () => {
  const me = await ghost(), [a, b] = [await cup(0, 1), await cup(3, 1)], got = await Promise.allSettled([a, b, a, b].map(id => d.tx(q => enter(q, id, me.id))));
  assert.equal(got.filter(r => r.status === 'fulfilled').length, 1); assert.equal(await money(me.id), START - ENTRY);
  await broke(me.id);
  const up = await Promise.allSettled([1, 2, 3].map(() => d.tx(q => topUp(q, me.id)))); assert.equal(up.filter(r => r.status === 'fulfilled').length, 1); assert.equal(await money(me.id), START);
  assert.equal((await wallet(d.q, me)).lines.length, 4);
});

test('no coins, no entry', async () => {
  const me = await ghost(), id = await cup(1, 2); await broke(me.id); await assert.rejects(d.tx(q => enter(q, id, me.id)), no('broke'));
});

test('skipping to the final only works alone, and says nothing on the leaderboard', async () => {
  const me = await ghost(), id = await cup(3, 2); await d.tx(q => enter(q, id, me.id)); await d.tx(q => fill(q, id, me.id)); await d.tx(q => skip(q, id, me.id));
  const p = await playOf(d, me); assert.equal(p.match!.round, FINAL); assert.equal(p.last, null); assert.equal((await ranks(d.q, -1, me)).me, null); await win(me); assert.equal(await money(me.id), START - ENTRY + PRIZE);
  const two = await bare(1), a = await ghost(), b = await ghost(); await d.tx(q => enter(q, two, a.id)); await d.tx(q => enter(q, two, b.id)); await d.tx(q => fill(q, two, a.id)); await assert.rejects(d.tx(q => skip(q, two, a.id)), no('others'));
});

test('a cup starts by itself when its evening comes, if anybody real is in it', async () => {
  const me = await ghost(), id = await cup(0, 0), other = await cup(3, 0); await d.tx(q => enter(q, id, me.id)); jump(25 * HOUR); await cupsNow(d, null);
  assert.equal((await playOf(d, me)).cup!.status, 'playing'); const [o] = await d.q('select status, starts_at from cups where id = $1', [other]); assert.equal(o.status, 'open'); assert.ok(o.starts_at > now());
  assert.equal((await d.q("select count(*)::int as n from cups where status = 'open'"))[0].n, 15, 'and a new one opens in its place');
  jump(DAY + HOUR); const p = await playOf(d, me); assert.equal(p.last!.how, 'late', 'a day of silence, and you are told that you ran out of time'); assert.equal(p.last!.end, 'lost'); assert.equal(p.cup, null); jump(2 * DAY); assert.equal((await playOf(d, me)).last, null);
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
  const two = await bare(2, 1), all = await Promise.all(Array.from({ length: PLACES }, ghost)); for (const g of all) await d.tx(q => enter(q, two, g.id));
  const [x] = await d.q<Match>("select * from matches where cup_id = $1 and status = 'ready' order by round, slot", [two]), who = (s: string | null) => all.find(g => g.id === s)!;
  await assert.rejects(time(x.id, who(x.a), { at: at(30) }), no('time')); await time(x.id, who(x.a), { at: at(3) }); await time(x.id, who(x.b), { agree: true });
  jump(3 * HOUR + 10 * MINUTE); await d.tx(q => refresh(q, two)); assert.equal((await d.q('select status from matches where id = $1', [x.id]))[0].status, 'ready'); jump(11 * MINUTE); await d.tx(q => refresh(q, two)); assert.equal((await d.q('select how from matches where id = $1', [x.id]))[0].how, 'late');
});

test('streaming: only real accounts go live, and only with a link we can show', async () => {
  assert.deepEqual(readLink('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3'), { site: 'youtube', id: 'dQw4w9WgXcQ' }); assert.deepEqual(readLink('youtube.com/live/dQw4w9WgXcQ?si=x'), { site: 'youtube', id: 'dQw4w9WgXcQ' }); assert.deepEqual(readLink('twitch.tv/Some_Ghost'), { site: 'twitch', id: 'some_ghost' });
  for (const bad of ['https://evil.com/watch?v=dQw4w9WgXcQ', 'https://youtube.com.evil.com/live/dQw4w9WgXcQ', 'https://youtube.com/@me', 'https://twitch.tv/videos/123', 'javascript:alert(1)', '', 'twitch.tv/a"><b>']) assert.equal(readLink(bad), null, bad);
  const g = await ghost(), me = await google(), id = await bare(4); for (const p of [g, me]) await d.tx(q => enter(q, id, p.id)); await d.tx(q => fill(q, id, me.id));
  const mine = (await playOf(d, me)).match!, theirs = (await playOf(d, g)).match!;
  await assert.rejects(goLive(d.tx, theirs.id, g, 'twitch.tv/some_ghost'), no('guest')); await assert.rejects(goLive(d.tx, mine.id, me, 'https://example.com'), no('link'));
  await goLive(d.tx, mine.id, me, 'twitch.tv/some_ghost'); let w = await watch(d, null); assert.equal(w.shows.length, 1); assert.equal(w.shows[0].live, true); assert.ok(w.cups.length === 15);
  await goLive(d.tx, mine.id, me, null); w = await watch(d, null); assert.equal(w.shows.length, 0);
});

test('names, pages to return to, and who sees what', async () => {
  for (const bad of ['ab', 'a'.repeat(17), '<b>x</b>', 'Sh1t Head', 'The Referee', 'GhostPot']) assert.throws(() => goodName(bad), no('name'), bad); assert.equal(goodName('  Night   Bus 2 '), 'Night Bus 2');
  assert.equal(inside('//evil.com'), '/play'); assert.equal(inside('/\\evil.com'), '/play'); assert.equal(inside('https://evil.com'), '/play'); assert.equal(inside('/join?invite=ABCD'), '/join?invite=ABCD');
  await assert.rejects(d.tx(q => guest(q, { look: LOOK, adult: false, terms: true })), no('adult')); await assert.rejects(d.tx(q => guest(q, { look: '99-0-0-0-0-0', adult: true, terms: true })), no('look'));
  const g = await ghost(), me = await google(), owner = await google(); await d.q("insert into people (player_id, google_id, email, real_name) values ($1, 'g1', 'someone@example.com', 'Some One')", [me.id]);
  const room = JSON.stringify([await ownerRoom(d.q), await cupsNow(d, g), await ranks(d.q, -1, g), await watch(d, g)]); assert.ok(!room.includes('someone@example.com') && !room.includes('Some One'), 'a real name is never sent along');
  assert.deepEqual(await unmask(d.q, owner.id, me.id), { email: 'someone@example.com', name: 'Some One' }); assert.equal((await d.q('select count(*)::int as n from looks where owner_id = $1 and player_id = $2', [owner.id, me.id]))[0].n, 1, 'and asking for one is written down'); await assert.rejects(unmask(d.q, owner.id, g.id), no('guest'));
});

test('Tonight is never in the past, and Friday and Saturday are the next ones', () => {
  for (let h = 0; h < 24 * 8; h++) { const at = new Date(Date.UTC(2026, 11, 14, h)); const [t, f, s] = [0, 1, 2].map(x => startOf(x, at)); assert.ok(t.getTime() - at.getTime() >= HOUR && t.getTime() - at.getTime() <= DAY + HOUR); assert.equal(f.getUTCDay(), 5); assert.equal(s.getUTCDay(), 6); for (const x of [f, s]) assert.ok(x > at && x.getTime() - at.getTime() <= 8 * DAY); }
});

test('after all of that, every coin is still accounted for', async () => {
  const { money: m } = await ownerRoom(d.q); assert.equal(m.off, 0); assert.equal(m.made, m.fees + m.pots + m.players + m.bank);
  const [bad] = await d.q<{ n: number }>("select count(*)::int as n from (select account from lines where account <> 'mint' group by account having sum(amount) < 0) x"); assert.equal(bad.n, 0, 'nobody is below zero');
});

test('a rush: forty people, three places, one cup, all at once', async () => {
  const id = await bare(3, 2), seated = await Promise.all(Array.from({ length: PLACES - 3 }, ghost)); for (const g of seated) await d.tx(q => enter(q, id, g.id));
  const crowd = await Promise.all(Array.from({ length: 40 }, ghost)), got = await Promise.allSettled(crowd.map(g => d.tx(q => enter(q, id, g.id))));
  assert.equal(got.filter(r => r.status === 'fulfilled').length, 3); got.forEach(r => r.status === 'rejected' && no('full')(r.reason));
  assert.equal(await balance(d.q, pot(id)), POT); assert.equal((await d.q('select count(*)::int as n from matches where cup_id = $1', [id]))[0].n, PLACES - 1, 'and only one draw');
  // everybody answers together
  const ready = await d.q<Match>("select * from matches where cup_id = $1 and status = 'ready'", [id]);
  const said = await Promise.allSettled(ready.flatMap(m => [answer(m.id, m.a!, 'won'), answer(m.id, m.b!, 'lost'), answer(m.id, m.a!, 'won')])); assert.equal(said.filter(r => r.status === 'fulfilled').length, ready.length * 2, 'one answer each');
  assert.equal((await d.q('select count(*)::int as n from matches where id = any($1) and winner = a', [ready.map(m => m.id)]))[0].n, ready.length);
  assert.equal((await ownerRoom(d.q)).money.off, 0);
});
