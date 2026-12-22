// Events, the games on the site and the prizes: everything the owner sets in their room.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { OTHER, PRIZE, PROOF_FROM } from '../lib/data.ts';
import { DAY, HOUR, MINUTE, SECOND, jump, now } from '../server/clock.ts';
import { cupOf, enter, leave, openCups, practise, refresh, sayHere, type Match } from '../server/cups.ts';
import { db, shut, type Db } from '../server/db.ts';
import { addGame, callOff, changeEvent, dropFromCups, enterCup, given, hideGame, makeEvent, setPrizes } from '../server/events.ts';
import { accept, challenge, claim, prove, rule } from '../server/matches.ts';
import { balance, move, player as purse } from '../server/money.ts';
import { guest, signIn, signUp, tagFor, whoIs, type Who } from '../server/players.ts';
import { shelf } from '../server/shelf.ts';
import { goIn, leaveTeam, makeTeam, removeFromTeam, teamsNow } from '../server/teams.ts';
import { checkTicket, ticketsOf } from '../server/tickets.ts';
import { cupPage, cupsNow, ownerRoom, playOf, playerPage, ranks, wallet, watch } from '../server/views.ts';

let d: Db, boss: Who, made = 0;
const LOOK = '0-1-0-0-0-7', PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]);
const ghost = async (): Promise<Who> => { const id = await d.tx(q => guest(q, { look: LOOK, adult: true, terms: true })); return (await whoIs(d.q, await signIn(d.q, id)))!; };
const account = async (): Promise<Who> => { const n = ++made; return (await whoIs(d.q, (await signUp(d.tx, { name: `Runner ${n}`, look: LOOK, adult: true, terms: true, email: `runner${n}@example.com`, password: 'a long enough one' })).token))!; };
const many = async (n: number, make = ghost) => { const l: Who[] = []; for (let i = 0; i < n; i++) l.push(await make()); return l; };
const no = (code: string) => (e: unknown) => (e as { code?: string }).code === code || assert.fail(`wanted ${code}, got ${(e as Error).message}`);
const money = (w: Who) => balance(d.q, purse(w.id));
const form = (f: object = {}) => ({ name: 'December Cup', game: 0, size: 1, places: 8, least: 2, prize: 5000, at: new Date(now().getTime() + 2 * HOUR).toISOString(), about: 'Bring your best.', ...f });
const make = async (f: object = {}) => (await d.tx(q => makeEvent(q, boss, form(f)))).id;
const go = (id: string, w: Who) => d.tx(q => enterCup(q, id, w, 'Tag, PS5'));
const begin = async (id: string) => { const [c] = await d.q<{ starts_at: Date }>('select starts_at from cups where id = $1', [id]); jump(c.starts_at.getTime() - now().getTime() - 10 * MINUTE); for (const p of await d.q<{ player_id: string }>('select player_id from seats where cup_id = $1', [id])) await d.tx(q => sayHere(q, id, p.player_id)); jump(10 * MINUTE + SECOND); await d.tx(q => refresh(q, id)); };
const state = async (id: string) => (await d.q<{ status: string; winner: string | null }>('select status, winner from cups where id = $1', [id]))[0];
const allOf = (id: string) => d.q<Match>('select * from matches where cup_id = $1 order by round, slot', [id]);
const say = (m: Match, who: string, s: string) => d.tx(q => claim(q, m.id, who, s));
async function playOut(id: string, champ: string) {
  for (let i = 0; i < 40; i++) {
    const on = (await allOf(id)).filter(m => m.status === 'ready'); if (!on.length) return;
    for (const m of on) {
      if (m.round >= PROOF_FROM) for (const p of [m.a!, m.b!]) await d.tx(q => prove(q, m.id, p, 'score', { picture: PNG }));
      const a = m.b !== champ; await say(m, m.a!, a ? 'won' : 'lost'); await say(m, m.b!, a ? 'lost' : 'won');
    }
  }
}
// a team of this many, ready to play this game
async function team(n: number, game = 0, kind = ghost, title?: string) {
  const all = await many(n, kind), [c] = all; await d.tx(q => makeTeam(q, c, { game, title, name: `Squad ${++made}`, tag: `tag ${made}` }));
  const code = (await teamsNow(d.q, c)).team!.join; for (const w of all.slice(1)) await d.tx(q => goIn(q, code, w, `tag ${++made}`));
  return all;
}

before(async () => { process.env.PGLITE_DIR = 'memory'; d = await db(); boss = await account(); await d.q('update players set owner = true where id = $1', [boss.id]); });
after(shut);

// coins from nowhere, so somebody can pay for a place
const rich = (w: Who, n: number) => d.tx(q => move(q, `test:${++made}`, 'prize', null, [['mint', -n], [purse(w.id), n]]));
const pay = (id: string, w: Who, saw: unknown) => d.tx(q => enterCup(q, id, w, 'Tag, PS5', saw));
const used = () => balance(d.q, 'entries');

test('every field of an event is checked', async () => {
  for (const [f, code] of [[{ name: 'x' }, 'name'], [{ name: '<b>Cup</b>' }, 'name'], [{ name: ['a cup', 'b'] }, 'name'], [{ game: 9 }, 'game'], [{ game: -1 }, 'game'], [{ size: 6 }, 'size'], [{ size: 0 }, 'size'], [{ places: 20 }, 'places'], [{ places: 5 }, 'places'], [{ least: 1 }, 'least'], [{ least: 9 }, 'least'],
    [{ prize: -5 }, 'prize'], [{ prize: 1.5 }, 'prize'], [{ prize: 2e6 }, 'prize'], [{ prize: 0 }, 'prize'], [{ prize: '' }, 'prize'], [{ fee: -1 }, 'fee'], [{ fee: 1.5 }, 'fee'], [{ fee: '' }, 'fee'], [{ fee: null }, 'fee'], [{ fee: 2e7 }, 'fee'], [{ at: 'soon' }, 'at'], [{ at: now().toISOString() }, 'at'], [{ at: new Date(now().getTime() + 200 * DAY).toISOString() }, 'at'], [{ about: 'x'.repeat(401) }, 'about'], [{ kind: 'cash', gift: '₦20,000' }, 'real']] as const) await assert.rejects(make(f), no(code), JSON.stringify(f));
  assert.equal((await cupsNow(d, null)).events.length, 0);
});

test('an event of every size is drawn so that the last match is the Final, and nobody meets an empty place twice', async () => {
  for (const [places, people] of [[4, 2], [4, 3], [8, 5], [16, 4], [16, 9], [32, 17], [32, 32]]) {
    const id = await make({ name: `Field ${places} ${people}`, places }), all = await many(people); for (const w of all) await go(id, w);
    assert.equal((await state(id)).status, 'open', 'it keeps to its time, even when it is full'); await begin(id);
    const field = [4, 8, 16, 32].find(f => f >= people)!, ms = await allOf(id), real = new Set(all.map(w => w.id)), first = ms.filter(m => m.round === 5 - Math.log2(field));
    assert.equal(ms.length, field - 1, `${people} people`); assert.equal(first.length, field / 2); assert.ok(first.every(m => real.has(m.a!)), 'somebody real stands in every first match'); assert.equal(first.filter(m => m.how === 'walkover').length, field - people);
    const champ = all[0]; await playOut(id, champ.id); const end = await state(id); assert.equal(end.status, 'won'); assert.equal(end.winner, champ.id); assert.equal(await money(champ), 5000);
    for (const w of all.slice(1)) assert.equal(await money(w), 0);
    const [f] = (await allOf(id)).filter(m => m.round === 4); assert.ok(real.has(f.a!) && real.has(f.b!), 'two people in the Final');
  }
});

test('the event is on the Cups, Play, Watch and profile pages by its name', async () => {
  const id = await make({ name: 'Lagos Night' }), [a, b] = await many(2); await go(id, a); await go(id, b);
  const e = (await cupsNow(d, a)).events.find(x => x.id === id)!; assert.equal(e.event, 'Lagos Night'); assert.equal(e.taken, 2); assert.equal(e.yours, true); assert.equal(e.faces.length, 2); assert.equal((await cupsNow(d, null)).events.find(x => x.id === id)!.yours, false);
  assert.ok(!(await cupsNow(d, null)).cups.some(c => c.id === id), 'it is not one of the evening cups');
  assert.equal((await playOf(d, a)).cup!.event, 'Lagos Night'); assert.equal((await playerPage(d.q, a.name))!.in!.event, 'Lagos Night'); await begin(id);
  const m = (await playOf(d, a)).match!; assert.equal(m.round, 4, 'two people in a field of four meet in the Final'); assert.equal(m.event, 'Lagos Night'); await playOut(id, a.id); assert.equal((await watch(d, null)).champions[0].event, 'Lagos Night');
});

test('too few people: it is called off, everybody is told, and nobody is stuck', async () => {
  const id = await make({ least: 4 }), all = await many(3); for (const w of all) await go(id, w); await begin(id);
  assert.equal((await state(id)).status, 'off'); for (const w of all) { const p = await playOf(d, w); assert.equal(p.cup, null); assert.equal(p.off, 'December Cup'); }
  await assert.rejects(go(id, await ghost()), no('off')); const other = await make(); await go(other, all[0]); assert.equal((await playOf(d, all[0])).off, null);
});

test('the owner calls off an event that is being played', async () => {
  const id = await make({ places: 16 }), all = await many(9); for (const w of all) await go(id, w); await begin(id); const [m] = (await allOf(id)).filter(x => x.status === 'ready'); await say(m, m.a!, 'won');
  await d.tx(q => callOff(q, id)); assert.equal((await state(id)).status, 'off'); assert.ok((await allOf(id)).every(x => x.status === 'void' || x.how === 'walkover'));
  for (const w of all) { assert.equal(await cupOf(d.q, w.id), null); assert.equal(await money(w), 0); assert.equal((await playOf(d, w)).off, 'December Cup'); } await assert.rejects(d.tx(q => callOff(q, id)), no('over')); await assert.rejects(say(m, m.b!, 'lost'), no('closed'));
  const evening = (await cupsNow(d, null)).cups[0]; await assert.rejects(d.tx(q => callOff(q, evening.id)), no('gone'), 'an evening cup is not an event');
});

test('what people came for stays as it was once somebody is in', async () => {
  const id = await make(), [a] = await many(1), change = (f: object) => d.tx(q => changeEvent(q, id, form(f)));
  await change({ name: 'New Name', size: 2, places: 16, game: 3, prize: 100 }); await change({}); await go(id, a);
  for (const f of [{ game: 1 }, { size: 2 }, { prize: 4999 }]) await assert.rejects(change(f), no('taken'), JSON.stringify(f));
  await change({ name: 'Better Cup', prize: 9000, places: 4 }); const e = (await cupsNow(d, null)).events.find(x => x.id === id)!; assert.equal(e.event, 'Better Cup'); assert.equal(e.prize, 9000); assert.equal(e.places, 4);
  await go(id, await ghost()); await begin(id); await assert.rejects(change({ prize: 99999 }), no('started')); await assert.rejects(go(id, await ghost()), no('started'));
});

test('an event fills up, you can leave before it starts, and one place at a time', async () => {
  const id = await make({ places: 4 }), all = await many(4); for (const w of all) await go(id, w); const late = await ghost(); await assert.rejects(go(id, late), no('full'));
  const other = await make(); await assert.rejects(go(other, all[0]), no('busy')); await d.tx(openCups); await d.tx(q => leave(q, id, all[0].id)); await go(id, late); await go(other, all[0]);
  const rush = await make({ places: 4 }), crowd = await many(9), got = await Promise.allSettled(crowd.map(w => go(rush, w))); assert.equal(got.filter(r => r.status === 'fulfilled').length, 4);
});

test('a team event: the captain brings the team, everybody sees the matches and everybody is paid', async () => {
  const id = await make({ name: 'Team Night', size: 2, places: 4, prize: 3000 }), A = await team(2), B = await team(2), C = await team(2), three = await team(3), odd = await team(2, 1), alone = await ghost();
  await assert.rejects(go(id, A[1]), no('captain')); await assert.rejects(go(id, three[0]), no('size')); await assert.rejects(go(id, odd[0]), no('game')); await assert.rejects(go(id, alone), no('alone')); await assert.rejects(d.tx(q => enter(q, id, alone.id, 'x x')), no('team'));
  for (const t of [A, B, C]) await go(id, t[0]);
  assert.equal((await cupsNow(d, A[1])).events.find(e => e.id === id)!.yours, true); const before = await playOf(d, A[1]); assert.equal(before.cup!.captain, false); assert.equal(before.cup!.size, 2); assert.equal(before.cup!.taken, 3, 'teams are counted, not people');
  // nobody in it can start something else, and the team stays together
  const solo = await make(); await assert.rejects(go(solo, A[1]), no('busy')); await assert.rejects(d.tx(q => challenge(q, A[1].id, 0, undefined, 'x x')), no('busy')); await assert.rejects(d.tx(q => leaveTeam(q, A[1].id)), no('event')); await assert.rejects(d.tx(q => leaveTeam(q, A[0].id, A[1].name)), no('event'));
  await assert.rejects(d.tx(q => leave(q, id, A[1].id)), no('captain')); await d.tx(q => leave(q, id, A[0].id)); assert.equal(await cupOf(d.q, A[1].id), null, 'the whole team is out'); await go(id, A[0]);
  await begin(id);
  const ms = (await allOf(id)).filter(m => m.status === 'ready'); assert.equal(ms.length, 1); const [m] = ms, mates = [A, B, C].filter(t => [m.a, m.b].includes(t[0].id)), idle = [A, B, C].find(t => ![m.a, m.b].includes(t[0].id))!;
  const seen = (await playOf(d, mates[0][1])).match!; assert.equal(seen.teams!.captain, false); assert.equal(seen.teams!.mine.mates.length, 2); assert.equal(seen.teams!.theirs.mates.length, 2); assert.equal(seen.event, 'Team Night'); assert.equal(seen.prize, 3000); assert.ok(seen.teams!.theirs.mates.every(p => p.tag));
  const through = (await playOf(d, idle[1])).match!; assert.equal(through.status, 'waiting'); assert.equal(through.teams, null); assert.equal(through.them, null);
  await assert.rejects(say(m, mates[0][1].id, 'won'), no('gone')); await playOut(id, mates[0][0].id);
  const end = await state(id); assert.equal(end.status, 'won'); assert.equal(end.winner, mates[0][0].id); for (const w of mates[0]) { assert.equal(await money(w), 3000); assert.equal((await wallet(d.q, w)).lines[0].event, 'Team Night'); const page = (await playerPage(d.q, w.name))!; assert.equal(page.cups.length, 1); assert.equal(page.cups[0].event, 'Team Night'); assert.equal(page.won, 2); }
  for (const w of [...mates[1], ...idle]) assert.equal(await money(w), 0);
  assert.equal((await ranks(d.q, -1, mates[0][0])).me, null, 'the leaderboard is one against one'); const top = (await watch(d, null)).champions.find(c => c.event === 'Team Night')!; assert.ok(top.team && top.name.startsWith('Squad')); await d.tx(q => leaveTeam(q, A[1].id));
  const [{ off }] = await d.q<{ off: number }>('select coalesce(sum(amount), 0)::int as off from lines'); assert.equal(off, 0);
});

test('a banned player leaves what has not started, and their team plays on without them', async () => {
  const id = await make({ size: 2, places: 4 }), A = await team(2), B = await team(2); await go(id, A[0]); await go(id, B[0]); await d.tx(q => dropFromCups(q, A[1].id)); await d.tx(q => removeFromTeam(q, A[1].id));
  assert.equal(await cupOf(d.q, A[0].id), null); const C = await team(2); await go(id, C[0]); await begin(id); await d.tx(q => dropFromCups(q, C[1].id)); await d.tx(q => removeFromTeam(q, C[1].id));
  assert.equal((await state(id)).status, 'playing'); await playOut(id, C[0].id); assert.equal(await money(C[0]), 5000); assert.equal(await money(C[1]), 0);
});

test('a real prize: only when it is switched on, only for accounts, and never won by chance', async () => {
  const gift = { kind: 'gadget', gift: 'A PS5 pad', prize: 0, places: 4 }; await assert.rejects(make(gift), no('real')); await d.tx(q => setPrizes(q, { real: true })); const id = await make(gift);
  await assert.rejects(go(id, await ghost()), no('guest')); await assert.rejects(go(id, boss), no('owner')); const [a, b] = await many(2, account); await go(id, a); await go(id, b); await assert.rejects(d.tx(q => changeEvent(q, id, form({ ...gift, gift: 'A sticker' }))), no('taken'));
  await d.tx(q => setPrizes(q, { real: false })); await d.tx(q => changeEvent(q, id, form({ ...gift, name: 'Pad Cup' }))); await assert.rejects(make(gift), no('real')); await begin(id);
  const final = async () => (await allOf(id)).find(m => m.round === 4)!; let m = await final(); assert.equal(m.status, 'ready'); assert.equal((await playOf(d, a)).match!.gift, 'A PS5 pad');
  // nobody ever answers, and then nobody decides
  jump(HOUR); await d.tx(q => refresh(q, id)); assert.equal((m = await final()).status, 'disputed'); jump(3 * DAY); await d.tx(q => refresh(q, id)); assert.equal((await final()).status, 'disputed', 'it waits for the owner'); assert.equal((await ownerRoom(d.q)).fights.find(f => f.id === m.id)!.event, 'Pad Cup');
  await d.tx(q => rule(q, m.id, boss.id, 'a')); const w = m.a === a.id ? a : b, g = (await ownerRoom(d.q)).give.find(x => x.id === id)!; assert.equal(g.to[0].id, w.id); assert.equal(g.gift, 'A PS5 pad'); assert.equal(g.given, null); assert.equal(await money(w), 0);
  await d.tx(q => given(q, id, true)); assert.ok((await ownerRoom(d.q)).give.find(x => x.id === id)!.given); await d.tx(q => given(q, id, false)); const plain = await make(); await assert.rejects(d.tx(q => given(q, plain, true)), no('gone'));
  await d.tx(q => setPrizes(q, { real: true })); const T = await team(2), teams = await make({ ...gift, size: 2 }); await assert.rejects(go(teams, T[0]), no('guest')); const U = await team(2, 0, account); await go(teams, U[0]); await d.tx(q => setPrizes(q, { real: false }));
});

test('the owner adds a game and takes one off', async () => {
  await assert.rejects(d.tx(q => addGame(q, { name: 'efootball', rule: 'First to 2.' })), no('have')); await assert.rejects(d.tx(q => addGame(q, { name: 'Chess', rule: '' })), no('rule')); await assert.rejects(d.tx(q => addGame(q, { name: 'www.evil.com', rule: 'First to 2.' })), no('game'));
  await d.tx(q => addGame(q, { name: 'Chess', rule: 'One 10 minute game.' })); await d.tx(q => addGame(q, { name: 'CHESS', rule: 'Best of 3.' })); assert.deepEqual((await shelf(d.q)).added, [{ name: 'Chess', rule: 'Best of 3.', team: '' }]);
  const id = await make({ game: OTHER, title: 'chess', name: 'Board Night' }), all = await many(2); for (const w of all) await go(id, w); await begin(id); await playOut(id, all[0].id);
  assert.equal((await cupsNow(d, null)).events.find(e => e.id === id)!.title, 'Chess'); assert.equal(await money(all[0]), 5000); const page = (await playerPage(d.q, all[0].name))!; assert.equal(page.others[0].title, 'Chess'); assert.equal((await wallet(d.q, all[0])).lines[0].title, 'Chess');
  await d.tx(q => hideGame(q, { name: 'Chess', hidden: true })); assert.deepEqual((await shelf(d.q)).added, []); const typed = await make({ game: OTHER, title: 'Chess', name: 'Typed again' }); assert.equal((await cupsNow(d, null)).events.find(e => e.id === typed)!.title, 'Chess', 'off the list, but the owner can still type it'); await d.tx(q => callOff(q, typed)); await assert.rejects(d.tx(q => hideGame(q, { name: 'Nothing', hidden: true })), no('gone'));
  // one of ours
  const w = await ghost(), was = (await cupsNow(d, null)).cups.filter(c => c.game === 2); assert.equal(was.length, 3); const inside = await ghost(); await d.tx(q => enter(q, was[1].id, inside.id, 'x x'));
  await d.tx(q => hideGame(q, { name: 'Mortal Kombat', hidden: true })); assert.deepEqual((await shelf(d.q)).hidden, [2]); const left = (await cupsNow(d, null)).cups; assert.deepEqual(left.filter(c => c.game === 2).map(c => c.id), [was[1].id], 'only the one somebody is in'); assert.equal(left.length, 13);
  for (const f of [() => d.tx(q => enter(q, was[1].id, w.id, 'x x')), () => d.tx(q => practise(q, 2, w.id)), () => d.tx(q => challenge(q, w.id, 2, undefined, 'x x')), () => d.tx(q => makeTeam(q, w, { game: 2, name: 'Kombat Crew', tag: 'x x' })), () => make({ game: 2 })]) await assert.rejects(f(), no('hidden'));
  for (const name of ['eFootball', 'EA FC', 'COD Mobile']) await d.tx(q => hideGame(q, { name, hidden: true })); await assert.rejects(d.tx(q => hideGame(q, { name: 'Free Fire', hidden: true })), no('last'));
  for (const name of ['eFootball', 'EA FC', 'COD Mobile', 'Mortal Kombat']) await d.tx(q => hideGame(q, { name, hidden: false })); assert.equal((await cupsNow(d, null)).cups.length, 15);
});

test('a new prize for evening cups never changes a cup somebody is in', async () => {
  const me = await ghost(), cups = (await cupsNow(d, null)).cups, mine = cups.find(c => c.game === 0 && c.day === 2)!; assert.equal(mine.prize, PRIZE); await d.tx(q => enter(q, mine.id, me.id, 'x x'));
  for (const prize of [0, -1, 1.5, 'lots', 1e7, null]) await assert.rejects(d.tx(q => setPrizes(q, { prize })), no('prize')); await d.tx(q => setPrizes(q, { prize: 20000 }));
  const now_ = (await cupsNow(d, null)).cups; assert.equal(now_.find(c => c.id === mine.id)!.prize, PRIZE); assert.ok(now_.filter(c => c.id !== mine.id && !c.taken).every(c => c.prize === 20000)); assert.equal((await shelf(d.q)).prize, 20000); await d.tx(q => setPrizes(q, { prize: PRIZE }));
});

test('everybody who enters gets a ticket with a code of their own, and loses it when they leave', async () => {
  const id = await make({ name: 'Ticket Night' }), [a, b, c] = await many(3); await go(id, a); await go(id, b);
  const [ta] = await ticketsOf(d.q, a.id), [tb] = await ticketsOf(d.q, b.id), all = [ta, tb].map(t => t.code);
  assert.ok(all.every(x => /^[A-HJKMNP-RT-Y346789]{8}$/.test(x)), all.join()); assert.notEqual(all[0], all[1]); assert.equal(ta.cup.event, 'Ticket Night'); assert.equal(ta.name, a.name); assert.equal(ta.state, 'in'); assert.equal(ta.cup.taken, 2);
  assert.equal((await playOf(d, a)).ticket!.code, ta.code, 'it is on the Play screen'); assert.equal((await playOf(d, c)).ticket, null); assert.deepEqual(await ticketsOf(d.q, c.id), []);
  for (const said of [JSON.stringify(await cupPage(d, id, b)), JSON.stringify(await cupsNow(d, b)), JSON.stringify(await playOf(d, b)), JSON.stringify(await watch(d, b)), JSON.stringify(await playerPage(d.q, a.name))]) assert.ok(!said.includes(ta.code), 'nobody else ever gets the code');
  assert.equal((await checkTicket(d.q, ` ${ta.code.slice(0, 4).toLowerCase()}-${ta.code.slice(4)} `)).name, a.name, 'the owner can type it any way');
  for (const x of ['', null, 'nope', 'AAAAAAAA', ta.code + 'A', { code: 1 }]) await assert.rejects(checkTicket(d.q, x), no('gone'));
  await d.tx(q => leave(q, id, a.id)); assert.deepEqual(await ticketsOf(d.q, a.id), []); await assert.rejects(checkTicket(d.q, ta.code), no('gone'));
  await go(id, a); const [again] = await ticketsOf(d.q, a.id); assert.notEqual(again.code, ta.code, 'a new place is a new ticket');
  await begin(id); await playOut(id, a.id); assert.equal((await ticketsOf(d.q, a.id))[0].state, 'won'); assert.equal((await ticketsOf(d.q, b.id))[0].state, 'out');
  const off = await make({ name: 'Never Happened' }); await go(off, c); await d.tx(q => callOff(q, off)); assert.equal((await ticketsOf(d.q, c.id))[0].state, 'off');
  const [p] = await many(1); await d.tx(q => practise(q, 0, p.id)); assert.deepEqual(await ticketsOf(d.q, p.id), [], 'a practice cup has no tickets'); assert.equal((await playOf(d, p)).ticket, null);
});

test('in a team event everybody in the team has a ticket, and they go when the captain takes the team out', async () => {
  const id = await make({ name: 'Team Tickets', size: 2 }), one = await team(2), two = await team(2); await go(id, one[0]); await go(id, two[0]);
  const all = await Promise.all([...one, ...two].map(w => ticketsOf(d.q, w.id))); assert.ok(all.every(t => t.length === 1 && t[0].team)); assert.equal(new Set(all.map(t => t[0].code)).size, 4); assert.equal(all[0][0].team, all[1][0].team);
  await d.tx(q => leave(q, id, one[0].id)); assert.deepEqual(await ticketsOf(d.q, one[1].id), []); assert.equal((await ticketsOf(d.q, two[1].id)).length, 1);
  await go(id, one[0]); await begin(id); await playOut(id, two[0].id); assert.equal((await ticketsOf(d.q, two[1].id))[0].state, 'won', 'the whole team won it'); assert.equal((await ticketsOf(d.q, one[1].id))[0].state, 'out');
});

test('anybody can see who plays who in a cup, and never a match code or an in-game name', async () => {
  const id = await make({ name: 'Open Draw', places: 8 }), all = await many(5), [a] = all; for (const w of all) await go(id, w);
  const before = await cupPage(d, id, null); assert.equal(before.matches.length, 0); assert.deepEqual(before.in.map(p => p.name), all.map(w => w.name)); assert.equal(before.yours, false); assert.equal(before.cup.taken, 5); assert.equal(before.cup.least, 2);
  await begin(id); const v = await cupPage(d, id, a), raw = await allOf(id), said = JSON.stringify(v);
  assert.equal(v.matches.length, 7); assert.equal(v.yours, true); assert.equal(v.in.length, 5, 'empty places are not people'); assert.ok(raw.every(m => !said.includes(`"${m.code}"`)), 'no match codes'); assert.ok(!said.includes('Tag, PS5'), 'no in-game names'); assert.ok(all.every(w => !said.includes(w.id)), 'no account numbers');
  const first = v.matches.filter(m => m.round === 2); assert.equal(first.length, 4); assert.equal(first.filter(m => m.walk && m.won).length, 3); assert.ok(first.filter(m => m.walk).every(m => [m.a!, m.b!].filter(s => s.practice).length === 1));
  assert.ok(first.some(m => m.a!.you || m.b!.you)); assert.ok(v.matches.filter(m => m.state === 'on').every(m => m.from));
  await playOut(id, a.id); const end = await cupPage(d, id, null); assert.equal(end.winner!.name, a.name); assert.ok(end.matches.every(m => m.state === 'over' && m.won));
  const p = (await many(1))[0]; await d.tx(q => practise(q, 0, p.id)); const own = (await cupOf(d.q, p.id))!; await assert.rejects(cupPage(d, own.id, p), no('gone'), 'a practice cup is nobody else\'s business'); await assert.rejects(cupPage(d, a.id, null), no('gone'));
});

test('an event with a price takes won coins, uses them up, and the prize stays what it was', async () => {
  const before = await used(), id = await make({ name: 'Priced', fee: 100000, prize: 250000, places: 4 }), [a, b, poor] = await many(3); await rich(a, 130000); await rich(b, 100000); await rich(poor, 99999);
  const [seen] = (await cupsNow(d, null)).events.filter(e => e.id === id); assert.equal(seen.fee, 100000, 'everybody can see the price before they sign in');
  await assert.rejects(pay(id, poor, 100000), no('coins')); assert.equal(await money(poor), 99999); assert.equal((await cupsNow(d, null)).events.find(e => e.id === id)!.taken, 0, 'somebody who cannot pay has no place');
  assert.equal((await ticketsOf(d.q, poor.id)).length, 0);
  for (const w of [a, b]) await pay(id, w, 100000);
  assert.deepEqual([await money(a), await money(b), (await used()) - before], [30000, 0, 200000]);
  assert.equal((await ticketsOf(d.q, a.id, id))[0].cup.fee, 100000); assert.equal((await wallet(d.q, a)).lines[0].what, 'entry');
  await begin(id); await playOut(id, a.id); assert.equal((await state(id)).winner, a.id);
  assert.deepEqual([await money(a), await money(b), (await used()) - before], [280000, 0, 200000], 'the winner gets the prize that was announced, and nothing comes back once it is played');
  const m = (await ownerRoom(d.q)).money; assert.equal(m.off, 0); assert.equal(m.entries, await used()); assert.equal(m.made, m.players + m.cups + m.entries + m.fees + m.gifts + m.bank, 'every coin is somewhere');
});

test('nobody pays a price they did not see, or pays twice', async () => {
  const id = await make({ name: 'Changing', fee: 1000 }), [a, b] = await many(2); await rich(a, 5000); await rich(b, 5000);
  for (const saw of [undefined, null, 0, 999, 'free']) await assert.rejects(pay(id, a, saw), no('price'), String(saw));
  await d.tx(q => changeEvent(q, id, form({ name: 'Changing', fee: 2000 }))); await assert.rejects(pay(id, a, 1000), no('price')); assert.equal(await money(a), 5000);
  // the button pressed twice at once, and two events at once
  const two = await make({ name: 'Other', fee: 3000 }), tries = await Promise.allSettled([pay(id, a, 2000), pay(id, a, 2000), pay(two, a, 3000)]);
  assert.equal(tries.filter(t => t.status === 'fulfilled').length, 1); assert.ok([3000, 2000].includes(await money(a)), 'one place, paid once');
  const at = (await cupOf(d.q, a.id))!.id; await d.tx(q => leave(q, at, a.id)); assert.equal(await money(a), 5000);
  await pay(id, b, 2000); await assert.rejects(d.tx(q => changeEvent(q, id, form({ name: 'Changing', fee: 0 }))), no('taken')); await assert.rejects(d.tx(q => changeEvent(q, id, form({ name: 'Changing', fee: 5000 }))), no('taken'));
  await d.tx(q => changeEvent(q, id, form({ name: 'Changed' }))); assert.equal((await cupsNow(d, null)).events.find(e => e.id === id)!.fee, 2000, 'a form without a price leaves it alone');
  for (const e of [id, two]) await d.tx(q => callOff(q, e)); assert.equal(await money(b), 5000);
});

test('leaving gives the coins back every time, and only once', async () => {
  const start = await used(), id = await make({ name: 'In and out', fee: 700 }), [a] = await many(1); await rich(a, 1000);
  for (let i = 0; i < 3; i++) { await pay(id, a, 700); assert.equal(await money(a), 300); await d.tx(q => leave(q, id, a.id)); assert.equal(await money(a), 1000); await assert.rejects(d.tx(q => leave(q, id, a.id)), no('gone')); }
  await pay(id, a, 700); await d.tx(q => dropFromCups(q, a.id)); assert.equal(await money(a), 1000, 'a banned player gives up the place and does not lose the coins'); assert.equal(await used(), start);
  await d.tx(q => callOff(q, id)); assert.equal(await money(a), 1000);
});

test('an event that is called off gives everybody their coins back, before it starts and in the middle', async () => {
  const start = await used(), few = await make({ name: 'Too few paid', fee: 400, least: 3 }), [a, b, c] = await many(3); for (const w of [a, b, c]) await rich(w, 400);
  for (const w of [a, b]) await pay(few, w, 400); await begin(few); assert.equal((await state(few)).status, 'off'); assert.deepEqual([await money(a), await money(b)], [400, 400]);
  const mid = await make({ name: 'Stopped', fee: 400, places: 4 }); for (const w of [a, b, c]) await pay(mid, w, 400); await begin(mid);
  await assert.rejects(d.tx(q => leave(q, mid, a.id)), no('started')); assert.equal(await money(a), 0);
  const m = (await allOf(mid)).find(x => x.status === 'ready')!; for (const p of [m.a!, m.b!]) await d.tx(q => prove(q, m.id, p, 'score', { picture: PNG })); await say(m, m.a!, 'won'); await say(m, m.b!, 'lost');
  await d.tx(q => callOff(q, mid)); assert.deepEqual([await money(a), await money(b), await money(c)], [400, 400, 400], 'also whoever was already out'); assert.equal(await used(), start);
  await assert.rejects(d.tx(q => callOff(q, mid)), no('over')); assert.equal(await money(a), 400);
});

test('in a team event the captain pays once, and nobody else in the team pays', async () => {
  const id = await make({ name: 'Paid pairs', size: 2, places: 4, fee: 900, prize: 2000 }), [cap, mate] = await team(2), [cap2, mate2] = await team(2);
  await rich(mate, 5000); await assert.rejects(pay(id, cap, 900), no('coins'), 'the coins of a mate are not the captain’s to spend'); assert.equal(await money(mate), 5000);
  await rich(cap, 900); await rich(cap2, 1000); await pay(id, cap, 900); await pay(id, cap2, 900);
  assert.deepEqual([await money(cap), await money(mate), await money(cap2)], [0, 5000, 100]); assert.equal((await playOf(d, mate)).cup!.fee, 900);
  await assert.rejects(d.tx(q => leave(q, id, mate2.id)), no('captain')); await d.tx(q => leave(q, id, cap2.id)); assert.equal(await money(cap2), 1000); assert.equal(await money(mate2), 0);
  await pay(id, cap2, 900); await begin(id); await playOut(id, cap.id); assert.deepEqual([await money(cap), await money(mate), await money(cap2)], [2000, 7000, 100]);
});

test('an old result does not stand in front of what they went into after it', async () => {
  const [a, b] = await many(2); for (const w of [a, b]) await d.tx(q => tagFor(q, w.id, 0, 'Tag'));
  const duel = async () => { const c = await d.tx(q => challenge(q, a.id, 0, null, 'Tag')); await d.tx(q => accept(q, c.invite, b.id, false, 'Tag')); return (await playOf(d, a)).match!; };
  const m = await duel(); await say({ id: m.id } as Match, a.id, 'won'); await say({ id: m.id } as Match, b.id, 'lost'); assert.equal((await playOf(d, a)).last!.id, m.id, 'the result shows while nothing else is on');
  jump(5 * SECOND); const n = await duel(), now_ = await playOf(d, a); assert.equal(now_.match!.id, n.id); assert.equal(now_.last, null, 'a new friend match comes first');
  await say({ id: n.id } as Match, a.id, 'lost'); await say({ id: n.id } as Match, b.id, 'won'); jump(5 * SECOND);
  const id = await make({ name: 'After that', places: 4 }); await go(id, a); const p = await playOf(d, a); assert.equal(p.last, null, 'the new ticket comes first'); assert.equal(p.cup!.event, 'After that'); assert.ok(p.ticket);
  jump(5 * SECOND); await d.tx(q => callOff(q, id));
});

test('the owner can type any game for an event, and one we know by that name is that one', async () => {
  const read = async (id: string) => (await d.q<{ game: number; title: string | null }>('select game, title from cups where id = $1', [id]))[0];
  assert.deepEqual(await read(await make({ name: 'Blood one', game: OTHER, title: '  Blood   Strike ' })), { game: OTHER, title: 'Blood Strike' });
  assert.deepEqual(await read(await make({ name: 'Known one', game: OTHER, title: 'free fire' })), { game: 4, title: null });
  for (const title of ['', 'x', '<b>x</b>', 'visit site.com', 'a'.repeat(31)]) await assert.rejects(make({ name: 'Bad one', game: OTHER, title }), no('game'), title);
  const id = (await cupsNow(d, null)).events.find(e => e.event === 'Blood one')!.id, all = await many(2); for (const w of all) await go(id, w); await begin(id); await playOut(id, all[0].id); assert.equal((await state(id)).winner, all[0].id, 'a typed game is played like any other');
  assert.equal((await playerPage(d.q, all[0].name))!.others[0].title, 'Blood Strike');
});
