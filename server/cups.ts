import { randomInt } from 'node:crypto';
import { DAYS, ENTRY, FEE, GAMES, PLACES, ROUNDS, coins } from '../lib/data.ts';
import { payBacks } from './backs.ts';
import { DAY, HOUR, MINUTE, SECOND, now } from './clock.ts';
import type { Q } from './db.ts';
import { balance, cup as pot, move, player as purse } from './money.ts';
import { tagFor } from './players.ts';
import { Stop } from './stop.ts';

export type Side = 'a' | 'b';
export type Said = 'won' | 'lost' | 'draw';
export type Match = {
  id: string; cup_id: string | null; game: number; round: number; slot: number; a: string | null; b: string | null; code: string; invite: string | null;
  status: 'waiting' | 'ready' | 'disputed' | 'decided' | 'void'; said_a: Said | null; said_b: Said | null; said_a_at: Date | null; said_b_at: Date | null;
  practice_says: 'agree' | 'disagree' | null; stream_a: string | null; stream_b: string | null; winner: string | null; how: string | null; again: number; again_why: string | null;
  play_at: Date | null; asked_at: Date | null; asked_by: string | null; ready_at: Date | null; disputed_at: Date | null; decided_at: Date | null;
};
export type Cup = { id: string; game: number; day: number; starts_at: Date; status: 'open' | 'playing' | 'won'; winner: string | null; practice: boolean };
type Seat = { player_id: string; kind: string; lost_in: number | null };

export const FINAL = ROUNDS.length - 1;
// how long the practice ghosts and the practice referee take to answer
export const THINKS = 2.5 * SECOND, WATCHES = 3.8 * SECOND;
// how long real people get. Somebody in a practice cup keeps nobody waiting, so they get a whole day
const PLAY_IN = 20 * MINUTE, ALONE_IN = DAY, ANSWER_IN = 5 * MINUTE, REFEREE_IN = 30 * MINUTE, REPLAYS = 2;

// Fans can back a side for this long after the draw, so a cup match begins when that closes, or at the time both players agreed on
const BACK_IN = 3 * MINUTE;
export const kickoff = (m: Match) => { const from = m.ready_at!.getTime() + (m.cup_id && !m.again ? BACK_IN : 0); return m.play_at && m.play_at.getTime() > from ? m.play_at : new Date(from); };
export const lateAt = (m: Match) => new Date(kickoff(m).getTime() + PLAY_IN);
export const backable = (m: Match) => m.status === 'ready' && !m.again && !m.said_a && !m.said_b && now() < kickoff(m);

const SAFE = 'ABCDEFGHJKMNPQRTUVWXY346789';   // no letters or numbers that look alike
export const newCode = (n = 4) => Array.from({ length: n }, () => SAFE[randomInt(SAFE.length)]).join('');
const shuffle = <T,>(l: T[]) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Friday or Saturday at 8 in the evening in Lagos, which is 7 in the evening UTC all year. Tonight is at 8 too, and for people who come later
// at 10, at midnight and at 2, so it really is tonight. Always at least an hour away.
export function startOf(day: number, at = now()) {
  const d = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate(), 19));
  if (day) { d.setUTCDate(d.getUTCDate() + (((day === 1 ? 5 : 6) - d.getUTCDay() + 7) % 7 || 7)); return d; }
  return new Date([-20, -18, 0, 2, 4, 6].map(h => d.getTime() + h * HOUR).find(t => t - at.getTime() >= HOUR)!);
}

export const note = (q: Q, what: string, cupId: string | null, matchId: string | null = null, detail: string | null = null) =>
  q('insert into events (cup_id, match_id, what, detail, at) values ($1, $2, $3, $4, $5)', [cupId, matchId, what, detail, now()]);

// Every game has one cup taking entries for each day. When one starts, the next one opens here.
export async function openCups(q: Q) {
  const have = new Set((await q<{ k: number }>(`select game * 10 + day as k from cups where status = 'open'`)).map(r => r.k));
  for (let game = 0; game < GAMES.length; game++) for (let day = 0; day < DAYS.length; day++) {
    if (have.has(game * 10 + day)) continue;
    await q(`insert into cups (game, day, starts_at, status, created_at) values ($1, $2, $3, 'open', $4) on conflict (game, day) where status = 'open' do nothing`, [game, day, startOf(day), now()]);
  }
}

// Practice ghosts stand in the places nobody took. Against people they only mark an empty place: whoever is drawn against one goes straight through.
const seatPractice = (q: Q, cupId: string, n: number) => q(
  `insert into seats (cup_id, player_id, at) select $1::uuid, id, $2::timestamptz from players where kind = 'practice' and id not in (select player_id from seats where cup_id = $1) order by random() limit $3`, [cupId, now(), n]);

const lock = async (q: Q, id: string) => (await q<Cup>('select id, game, day, starts_at, status, winner, practice from cups where id = $1 for update', [id]))[0];

// The cup somebody still has a place in, if any.
export const cupOf = async (q: Q, me: string) => (await q<Cup>(
  `select c.id, c.game, c.day, c.starts_at, c.status, c.winner, c.practice from seats s join cups c on c.id = s.cup_id where s.player_id = $1 and (c.status = 'open' or (c.status = 'playing' and s.lost_in is null)) limit 1`, [me]))[0] ?? null;
// Every free match somebody still has to play, soonest first. One is "on" from ten minutes before its time. Before that it is only in the diary and blocks nothing.
export const friendliesOf = (q: Q, me: string) => q<Match>(
  `select * from matches where cup_id is null and (a = $1 or b = $1) and status in ('waiting', 'ready') order by play_at nulls first, created_at desc`, [me]);
export const isOn = (m: Match) => !m.play_at || m.play_at.getTime() - now().getTime() <= 10 * MINUTE;
export const DIARY = 5;

// Can this player start something? later: it is only going into the diary
export async function free(q: Q, me: string, later = false) {
  await q('select id from players where id = $1 for no key update', [me]);   // one thing at a time, even from two open tabs
  const diary = await friendliesOf(q, me);
  if (later) { if (diary.length >= DIARY) throw new Stop(409, 'busy', `You can have ${DIARY} friend matches planned at once. Play or cancel one first.`); return; }
  if (await cupOf(q, me)) throw new Stop(409, 'busy', 'You already have a place in a cup. Finish that one first.');
  if (diary.some(isOn)) throw new Stop(409, 'busy', 'You already have a match on. Finish that one first.');
}

export async function enter(q: Q, id: string, me: string, tag?: unknown) {
  const c = await lock(q, id);
  if (!c || c.practice) throw new Stop(404, 'gone', 'We cannot find that cup.');
  await free(q, me); await tagFor(q, me, c.game, tag);
  const taken = (await q<{ n: number }>('select count(*)::int as n from seats where cup_id = $1', [id]))[0].n;
  if (c.status !== 'open' || taken >= PLACES) throw new Stop(409, 'full', 'That cup has just filled up. Pick another one.');
  if (await balance(q, purse(me)) < ENTRY) throw new Stop(402, 'broke', `You need ${coins(ENTRY)} to enter. Get more first, they are free.`);
  const [seat] = await q<{ id: string }>('insert into seats (cup_id, player_id, at) values ($1, $2, $3) returning id', [id, me, now()]);
  await move(q, `entry:${seat.id}`, 'entry', id, [[purse(me), -ENTRY], [pot(id), ENTRY]]);
  await note(q, 'entered', id, null, me);
  if (taken + 1 === PLACES) await start(q, c);
}

// Takes somebody out of a cup that has not started and gives their entry back. why: they left, or nobody else came
async function giveBack(q: Q, id: string, who: string, why: 'left' | 'alone') {
  const [seat] = await q<{ id: string }>('delete from seats where cup_id = $1 and player_id = $2 returning id', [id, who]);
  if (!seat) throw new Stop(404, 'gone', 'You do not have a place in this cup.');
  await move(q, `refund:${seat.id}`, 'refund', id, [[pot(id), -ENTRY], [purse(who), ENTRY]]);
  await note(q, why, id, null, who);
}

export async function leave(q: Q, id: string, me: string) {
  const c = await lock(q, id);
  // a practice cup is nobody else's, so you can walk out of it whenever you like
  if (c?.practice) return void await refresh(q, id, t => { const m = t.all.find(x => (x.status === 'ready' || x.status === 'disputed') && (x.a === me || x.b === me)); if (m) t.decide(m, m.a === me ? m.b : m.a, 'cancelled'); });
  if (c?.status !== 'open') throw new Stop(409, 'started', 'This cup has started, so nobody can leave it any more.');
  await giveBack(q, id, me, 'left');
}

// A cup to learn with: you and 19 practice ghosts, right now. It costs nothing, pays nothing and is not counted anywhere.
export async function practise(q: Q, game: number, me: string) {
  await free(q, me);
  const [c] = await q<Cup>(`insert into cups (game, day, starts_at, status, practice, created_at) values ($1, 0, $2, 'playing', true, $2) returning id, game, day, starts_at, status, winner, practice`, [game, now()]);
  await q('insert into seats (cup_id, player_id, at) values ($1, $2, $3)', [c.id, me, now()]);
  await start(q, c);
}

const kinds = (q: Q, id: string) => q<Seat>('select s.player_id, p.kind, s.lost_in from seats s join players p on p.id = s.player_id where s.cup_id = $1 order by s.at, s.id', [id]);

// The draw. Eight of the twenty play a first round, and the other twelve go straight to the last 16. After that the winner of one match always meets the winner of its neighbour.
async function start(q: Q, c: Cup) {
  await seatPractice(q, c.id, PLACES - (await kinds(q, c.id)).length);
  const seats = await kinds(q, c.id), t = now();
  if (seats.length !== PLACES) throw new Error(`cup ${c.id} has ${seats.length} seats`);
  await q(`update cups set status = 'playing', full_at = $2 where id = $1`, [c.id, t]); c.status = 'playing';
  const o = shuffle(seats.map(s => s.player_id)), rows: [number, number, string | null, string | null][] = [];
  for (let i = 0; i < 4; i++) rows.push([0, i, o[2 * i], o[2 * i + 1]]);
  for (let i = 0; i < 4; i++) rows.push([1, i, null, o[8 + i]]);
  for (let i = 0; i < 4; i++) rows.push([1, 4 + i, o[12 + 2 * i], o[13 + 2 * i]]);
  for (let r = 2; r <= FINAL; r++) for (let i = 0; i < 16 >> r; i++) rows.push([r, i, null, null]);
  await q(`insert into matches (cup_id, game, round, slot, a, b, code, status, created_at, ready_at)
    select $1::uuid, $2::int, r, s, a, b, code, case when a is null or b is null then 'waiting' else 'ready' end, $3::timestamptz, case when a is null or b is null then null else $3::timestamptz end
    from unnest($4::int[], $5::int[], $6::uuid[], $7::uuid[], $8::text[]) as x(r, s, a, b, code)`,
    [c.id, c.game, t, rows.map(r => r[0]), rows.map(r => r[1]), rows.map(r => r[2]), rows.map(r => r[3]), rows.map(() => newCode())]);
  await note(q, 'draw', c.id, null, o.join(' '));
  await settle(q, c);
}

// Everything that can happen to the matches of one cup, worked out in memory and then saved. A free match is a table with one match and no cup.
export class Table {
  q: Q; cup: Cup | null; all: Match[]; seats: Map<string, Seat>; t = now();
  touched = new Set<Match>(); score: [string, number, number][] = []; log: [string, Match, string | null][] = []; out = new Map<string, number>(); champion: string | null = null;
  constructor(q: Q, cup: Cup | null, all: Match[], seats: Seat[]) { this.q = q; this.cup = cup; this.all = all; this.seats = new Map(seats.map(s => [s.player_id, s])); }

  practice(id: string | null) { return !!id && this.seats.get(id)?.kind === 'practice'; }

  decide(m: Match, winner: string | null, how: string) {
    Object.assign(m, { status: winner || how === 'draw' ? 'decided' : 'void', winner, how, decided_at: this.t });
    this.touched.add(m); this.log.push(['decided', m, `${how} ${winner ?? ''}`.trim()]);
    if (!this.cup || !winner) return;
    const loser = winner === m.a ? m.b! : m.a!;
    this.out.set(loser, m.round); this.seats.get(loser)!.lost_in = m.round;
    // only a match two people really played goes on the leaderboard. An empty place, a coin toss or two people who never came say nothing about how good anyone is
    if (!this.cup.practice && !['practice', 'walkover', 'coin'].includes(how) && (m.said_a || m.said_b)) this.score.push([winner, 1, 0], [loser, 0, 1]);
    if (m.round === FINAL) { this.champion = winner; return; }
    const n = this.all.find(x => x.round === m.round + 1 && x.slot === (m.round ? m.slot >> 1 : m.slot))!;
    n[m.round && m.slot % 2 ? 'b' : 'a'] = winner;
    if (n.a && n.b) Object.assign(n, { status: 'ready', ready_at: this.t });
    this.touched.add(n); this.tick(n);
  }

  // play it again: a draw in a cup, or a dispute nobody could settle
  replay(m: Match, why: string) {
    Object.assign(m, { status: 'ready', said_a: null, said_b: null, said_a_at: null, said_b_at: null, practice_says: null, disputed_at: null, again: m.again + 1, again_why: why, ready_at: this.t, play_at: null, asked_at: null, asked_by: null, code: newCode() });
    this.touched.add(m); this.log.push(['again', m, why]);
  }

  // both have answered
  compare(m: Match) {
    const s = `${m.said_a} ${m.said_b}`;
    if (s === 'won lost') return this.decide(m, m.a, 'agreed');
    if (s === 'lost won') return this.decide(m, m.b, 'agreed');
    if (s === 'draw draw') return this.cup ? this.replay(m, 'draw') : this.decide(m, null, 'draw');
    if (!this.cup) return this.decide(m, null, 'disagreed');
    Object.assign(m, { status: 'disputed', disputed_at: this.t }); this.touched.add(m); this.log.push(['disputed', m, s]);
  }

  // Moves one match on if its time has come. sent: when each player's recording arrived, for matches in dispute
  tick(m: Match, sent: { a?: Date; b?: Date } = {}) {
    if (m.status !== 'ready' && m.status !== 'disputed') return;
    const pa = this.practice(m.a), pb = this.practice(m.b), since = (d: Date | null | undefined) => (d ? this.t.getTime() - d.getTime() : -1);
    if (pa && pb) return this.decide(m, randomInt(2) ? m.a : m.b, 'practice');
    if ((pa || pb) && this.cup && !this.cup.practice) return this.decide(m, pa ? m.b : m.a, 'walkover');
    const bot: Side | null = pa ? 'a' : pb ? 'b' : null, me: Side = bot === 'a' ? 'b' : 'a';
    if (m.status === 'ready') {
      const mine = m[`said_${me}`];
      if (bot && mine && !m[`said_${bot}`] && since(m[`said_${me}_at`]) >= THINKS) {
        const agree: Record<Said, Said> = { won: 'lost', lost: 'won', draw: 'draw' }, not: Record<Said, Said> = { won: 'won', lost: 'draw', draw: 'won' };
        m[`said_${bot}`] = (m.practice_says === 'disagree' ? not : agree)[mine]; m[`said_${bot}_at`] = this.t;
      }
      if (m.said_a && m.said_b) return this.compare(m);
      // somebody never came back
      const early = m.said_a ? since(m.said_a_at) : m.said_b ? since(m.said_b_at) : Infinity;
      if (!m.a || !m.b || this.t.getTime() - kickoff(m).getTime() < (this.cup && !this.cup.practice ? PLAY_IN : ALONE_IN) || early < ANSWER_IN) return;
      if (!this.cup) return this.decide(m, null, 'late');
      if (m.said_a) return this.decide(m, m.said_a === 'lost' ? m.b : m.a, 'late');
      if (m.said_b) return this.decide(m, m.said_b === 'lost' ? m.a : m.b, 'late');
      return this.decide(m, bot ? m[bot] : randomInt(2) ? m.a : m.b, 'late');
    }
    if (bot) {
      // the practice ghost was told to disagree, so the practice referee finds for the visitor
      if (since(sent[me]) < WATCHES) { if (since(m.disputed_at) >= ALONE_IN) this.decide(m, m[bot], 'late'); return; }
      const mine = m[`said_${me}`];
      return mine === 'draw' ? this.replay(m, 'draw') : this.decide(m, mine === 'won' ? m[me] : m[bot], 'referee');
    }
    if (since(m.disputed_at) < REFEREE_IN) return;
    // no referee came. Whoever sent a recording when the other did not goes through, otherwise they play again
    if (!sent.a !== !sent.b) return this.decide(m, sent.a ? m.a : m.b, 'proof');
    if (m.again < REPLAYS) return this.replay(m, 'referee');
    this.decide(m, randomInt(2) ? m.a : m.b, 'coin');
  }

  async save() {
    const { q, cup } = this;
    for (const m of this.touched) await q(
      `update matches set a = $2, b = $3, code = $4, status = $5, said_a = $6, said_b = $7, said_a_at = $8, said_b_at = $9, practice_says = $10, winner = $11, how = $12, again = $13, again_why = $14, ready_at = $15, disputed_at = $16, decided_at = $17, stream_a = $18, stream_b = $19, play_at = $20, asked_at = $21, asked_by = $22 where id = $1`,
      [m.id, m.a, m.b, m.code, m.status, m.said_a, m.said_b, m.said_a_at, m.said_b_at, m.practice_says, m.winner, m.how, m.again, m.again_why, m.ready_at, m.disputed_at, m.decided_at, m.stream_a, m.stream_b, m.play_at, m.asked_at, m.asked_by]);
    if (this.log.length) await q('insert into events (cup_id, match_id, what, detail, at) select $1::uuid, m, w, d, $2::timestamptz from unnest($3::uuid[], $4::text[], $5::text[]) as x(m, w, d)', [cup?.id ?? null, this.t, this.log.map(l => l[1].id), this.log.map(l => l[0]), this.log.map(l => l[2])]);
    if (!cup) return;
    if (this.out.size) await q('update seats set lost_in = x.r from unnest($2::uuid[], $3::int[]) as x(p, r) where cup_id = $1 and player_id = x.p', [cup.id, [...this.out.keys()], [...this.out.values()]]);
    for (const [p, w, l] of this.score) await q('insert into records as r (player_id, game, won, lost) values ($1, $2, $3, $4) on conflict (player_id, game) do update set won = r.won + excluded.won, lost = r.lost + excluded.lost', [p, cup.game, w, l]);
    if (this.champion) {
      const w = this.champion;
      await q(`update cups set status = 'won', winner = $2, won_at = $3 where id = $1`, [cup.id, w, this.t]); cup.status = 'won'; cup.winner = w;
      // the pot is what the people in this cup put in, however many came
      const full = await balance(q, pot(cup.id)), fee = Math.round(full * FEE);
      if (full) await move(q, `prize:${cup.id}`, 'prize', cup.id, [[pot(cup.id), -full], [this.practice(w) ? 'mint' : purse(w), full - fee], ['house', fee]]);
      await note(q, 'won', cup.id, null, w);
    }
    if (!cup.practice) await payBacks(q, cup.id, [...this.touched].filter(m => m.status === 'decided' || m.status === 'void'));
  }
}

const sentIn = async (q: Q, all: Match[]) => {
  const open = all.filter(m => m.status === 'disputed'), by = new Map<string, { a?: Date; b?: Date }>();
  if (!open.length) return by;
  for (const p of await q<{ match_id: string; player_id: string; at: Date }>(`select p.match_id, p.player_id, p.at from proofs p join matches m on m.id = p.match_id and m.again = p.again where p.kind = 'recording' and p.match_id = any($1::uuid[])`, [open.map(m => m.id)])) {
    const m = open.find(x => x.id === p.match_id)!; by.set(m.id, { ...by.get(m.id), [p.player_id === m.a ? 'a' : 'b']: p.at });
  }
  return by;
};

// Reads a cup that is already locked, lets work change it, moves everything on that is due, and saves it.
async function settle(q: Q, c: Cup, work: (t: Table) => void | Promise<void> = () => {}) {
  if (c.status !== 'playing') return;
  const t = new Table(q, c, await q<Match>('select * from matches where cup_id = $1 order by round, slot', [c.id]), await kinds(q, c.id)), sent = await sentIn(q, t.all);
  await work(t);
  for (const m of t.all) t.tick(m, sent.get(m.id));
  await t.save();
}

// Brings a cup up to date. A cup whose time has come starts if at least two people are in it. Somebody who waited alone gets their coins back, and the cup moves to its next time.
export async function refresh(q: Q, id: string, work?: (t: Table) => void | Promise<void>) {
  const c = await lock(q, id);
  if (c?.status === 'open' && c.starts_at.getTime() <= now().getTime()) {
    const seats = await kinds(q, id);
    if (seats.length > 1) await start(q, c);
    else { if (seats[0]) await giveBack(q, id, seats[0].player_id, 'alone'); c.starts_at = startOf(c.day); await q('update cups set starts_at = $2 where id = $1', [id, c.starts_at]); }
  }
  if (c) await settle(q, c, work);
  return c;
}

// The same for a free match. It is never in dispute: if the two answers differ, it just does not count.
export async function refreshFriendly(q: Q, id: string, work: (t: Table) => void | Promise<void> = () => {}) {
  const [m] = await q<Match>('select * from matches where id = $1 and cup_id is null for update', [id]);
  if (!m) return null;
  const seats = await q<Seat>('select id as player_id, kind, null::smallint as lost_in from players where id = any($1::uuid[])', [[m.a, m.b].filter(Boolean)]);
  const t = new Table(q, null, [m], seats);
  await work(t); t.tick(m); await t.save();
  return m;
}

// In a practice cup you can jump to the final to see how a cup ends.
export const skip = (q: Q, id: string, me: string) => refresh(q, id, t => {
  if (!t.cup?.practice) throw new Stop(409, 'others', 'Only a practice cup can be skipped.');
  for (let go = 0; go < FINAL; go++) { const m = t.all.find(x => x.status === 'ready' && (x.a === me || x.b === me)); if (!m || m.round === FINAL) return; t.decide(m, me, 'skipped'); }
});
