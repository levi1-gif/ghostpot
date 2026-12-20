import { randomInt } from 'node:crypto';
import { DAYS, FIELDS, GAMES, PLACES, ROUNDS, amount, coins } from '../lib/data.ts';
import { DAY, HOUR, MINUTE, SECOND, now } from './clock.ts';
import type { Q } from './db.ts';
import { balance, move, player as purse, undo } from './money.ts';
import { tagFor } from './players.ts';
import { onShelf, shelf } from './shelf.ts';
import { Stop } from './stop.ts';

export type Side = 'a' | 'b';
export type Said = 'won' | 'lost' | 'draw';
export type Match = {
  id: string; cup_id: string | null; game: number; title: string | null; round: number; slot: number; a: string | null; b: string | null; code: string; invite: string | null;
  status: 'waiting' | 'ready' | 'disputed' | 'decided' | 'void'; said_a: Said | null; said_b: Said | null; said_a_at: Date | null; said_b_at: Date | null;
  practice_says: 'agree' | 'disagree' | null; stream_a: string | null; stream_b: string | null; winner: string | null; how: string | null; again: number; again_why: string | null;
  play_at: Date | null; asked_at: Date | null; asked_by: string | null; ready_at: Date | null; disputed_at: Date | null; decided_at: Date | null; team_a: string | null; team_b: string | null;
};
// event: the name of one the owner set up, and empty for the evening cups. size: how many play on each side. gift: a real prize, in words. fee: what one place costs in won coins, for a player or for a whole team
export type Cup = { id: string; game: number; title: string | null; day: number; starts_at: Date; status: 'open' | 'playing' | 'won' | 'off'; winner: string | null; practice: boolean; prize: number; event: string | null; places: number; size: number; least: number; gift: string | null; fee: number };
const CUP = 'id, game, title, day, starts_at, status, winner, practice, prize, event, places, size, least, gift, fee';
type Seat = { player_id: string; kind: string; lost_in: number | null; team_id: string | null };

export const FINAL = ROUNDS.length - 1;
// how long the practice ghosts and the practice referee take to answer
export const THINKS = 2.5 * SECOND, WATCHES = 3.8 * SECOND;
// how long real people get. Somebody in a practice cup keeps nobody waiting, so they get a whole day
const PLAY_IN = 20 * MINUTE, ALONE_IN = DAY, ANSWER_IN = 5 * MINUTE, REFEREE_IN = 30 * MINUTE, REPLAYS = 2;

// Time to see who you were drawn against and find each other in the game. A cup match begins after this, or at the time both players agreed on
const FIND_IN = 3 * MINUTE;
export const kickoff = (m: Match) => { const from = m.ready_at!.getTime() + (m.cup_id && !m.again ? FIND_IN : 0); return m.play_at && m.play_at.getTime() > from ? m.play_at : new Date(from); };
export const lateAt = (m: Match) => new Date(kickoff(m).getTime() + PLAY_IN);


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
  const have = new Set((await q<{ k: number }>(`select game * 10 + day as k from cups where status = 'open' and event is null`)).map(r => r.k)), { hidden, prize } = await shelf(q);
  for (let game = 0; game < GAMES.length; game++) for (let day = 0; day < DAYS.length; day++) {
    if (hidden.includes(game) || have.has(game * 10 + day)) continue;
    await q(`insert into cups (game, day, starts_at, status, created_at, prize) values ($1, $2, $3, 'open', $4, $5) on conflict (game, day) where status = 'open' and event is null do nothing`, [game, day, startOf(day), now(), prize]);
  }
}

// Practice ghosts stand in the places nobody took. Against people they only mark an empty place: whoever is drawn against one goes straight through.
const seatPractice = (q: Q, cupId: string, n: number) => q(
  `insert into seats (cup_id, player_id, at) select $1::uuid, id, $2::timestamptz from players where kind = 'practice' and id not in (select player_id from seats where cup_id = $1) order by random() limit $3`, [cupId, now(), n]);

export const lock = async (q: Q, id: string) => (await q<Cup>(`select ${CUP} from cups where id = $1 for update`, [id]))[0];

// The places somebody (who, a piece of SQL) still has in a cup: their own, or the one their captain holds for their team
export const placeOf = (who: string) => `from seats s join cups c on c.id = s.cup_id where (s.player_id = ${who} or exists (select 1 from squads k where k.cup_id = s.cup_id and k.captain = s.player_id and k.player_id = ${who})) and (c.status = 'open' or (c.status = 'playing' and s.lost_in is null))`;
// The cup somebody still has a place in, if any. seat: whoever holds that place, which is the captain in a team event
export const cupOf = async (q: Q, me: string) => (await q<Cup & { seat: string }>(`select ${CUP.split(', ').map(c => `c.${c}`).join(', ')}, s.player_id as seat ${placeOf('$1')} limit 1`, [me]))[0] ?? null;
// Every free match somebody still has to play, alone or in a team, soonest first. One is "on" from ten minutes before its time. Before that it is only in the diary and blocks nothing.
export const friendliesOf = (q: Q, me: string) => q<Match>(
  `select * from matches where cup_id is null and (a = $1 or b = $1 or id in (select match_id from lineups where player_id = $1)) and status in ('waiting', 'ready') order by play_at nulls first, created_at desc`, [me]);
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

export async function enter(q: Q, id: string, me: string, tag?: unknown, saw?: unknown) {
  const c = await canTake(q, id, [me], saw);
  if (c.size > 1) throw new Stop(409, 'team', 'This one is for teams. Your captain enters the whole team.');
  await free(q, me); await tagFor(q, me, c.game, tag);
  const full = await sit(q, c, me);
  // an evening cup starts as soon as it is full. An event keeps to the time it was announced for
  if (full && !c.event) await start(q, c);
}
// Holds a cup still and looks whether these people may come in at all. saw: the price that was on their screen, so nobody ever pays one they did not see
export async function canTake(q: Q, id: string, who: string[], saw?: unknown) {
  const c = await lock(q, id);
  if (!c || c.practice) throw new Stop(404, 'gone', 'We cannot find that cup.');
  if (!c.event) await onShelf(q, c.game);
  else if (c.status === 'off') throw new Stop(409, 'off', 'This event was called off.');
  else if (c.status !== 'open' || c.starts_at.getTime() <= now().getTime()) throw new Stop(409, 'started', 'This event has started, so nobody can come in any more.');
  if (c.fee && Number(saw) !== c.fee) throw new Stop(409, 'price', `It costs ${coins(c.fee)} to enter now. Press the button again if that is fine.`);
  if (c.gift) for (const p of await q<{ kind: string; owner: boolean }>('select kind, owner from players where id = any($1::uuid[])', [who])) {
    if (p.owner) throw new Stop(403, 'owner', 'You give this prize, so you cannot play for it.');
    if (p.kind !== 'account') throw new Stop(403, 'guest', `This event has a real prize, so ${who.length > 1 ? 'everybody in your team needs an account' : 'you need an account'}. It is free.`);
  }
  return c;
}
// Takes one place, and says whether that was the last one
export async function sit(q: Q, c: Cup, who: string, team: string | null = null) {
  const taken = (await q<{ n: number }>('select count(*)::int as n from seats where cup_id = $1', [c.id]))[0].n;
  if (c.status !== 'open' || taken >= c.places) throw new Stop(409, 'full', c.event ? 'This event is full.' : 'That cup has just filled up. Pick another one.');
  const [seat] = await q<{ id: string }>('insert into seats (cup_id, player_id, at, team_id) values ($1, $2, $3, $4) returning id', [c.id, who, now(), team]);
  // the price of a place is used up, and never becomes part of a prize. Whoever calls this already holds the player still, so the same coins cannot pay twice
  if (c.fee) {
    const has = await balance(q, purse(who)); if (has < c.fee) throw new Stop(409, 'coins', `You need ${coins(c.fee)} to enter, and you have ${amount(has)}.`);
    await move(q, `fee:${seat.id}`, 'entry', c.id, [[purse(who), -c.fee], ['entries', c.fee]]);
  }
  await note(q, 'entered', c.id, null, who); await ticketFor(q, c.id, [who]);
  return taken + 1 === c.places;
}
// A ticket for everybody who does not have one for this cup yet
export const ticketFor = (q: Q, id: string, who: string[]) => q('insert into tickets (code, cup_id, player_id, at) select c, $1::uuid, p, $2::timestamptz from unnest($3::text[], $4::uuid[]) as x(c, p) on conflict (cup_id, player_id) do nothing', [id, now(), who.map(() => newCode(8)), who]);

// What somebody paid for their place goes back to them
const payBack = (q: Q, seat: string) => undo(q, `fee:${seat}`, `unfee:${seat}`, 'refund');
// Takes somebody out of a cup that has not started. why: they left, or nobody else came
export async function takeOut(q: Q, id: string, who: string, why: 'left' | 'alone') {
  const [seat] = await q<{ id: string }>('delete from seats where cup_id = $1 and player_id = $2 returning id', [id, who]);
  if (!seat) throw new Stop(404, 'gone', 'You do not have a place in this cup.');
  await payBack(q, seat.id);
  await q('delete from tickets where cup_id = $1 and (player_id = $2 or player_id in (select player_id from squads where cup_id = $1 and captain = $2))', [id, who]);
  await q('delete from squads where cup_id = $1 and captain = $2', [id, who]);
  await note(q, why, id, null, who);
}

// An event that will not happen, or will not be finished. Everybody in it is told on the Play screen and gets back what they paid, and nobody won
export async function callOff(q: Q, c: Cup, why: string) {
  await q("update matches set status = 'void', how = 'cancelled', decided_at = $2, stream_a = null, stream_b = null where cup_id = $1 and status in ('waiting', 'ready', 'disputed')", [c.id, now()]);
  await q("insert into events (cup_id, what, detail, at) select $1::uuid, 'called off', x.p::text, $2::timestamptz from (select s.player_id as p from seats s join players p on p.id = s.player_id where s.cup_id = $1 and p.kind <> 'practice' union select player_id from squads where cup_id = $1) x", [c.id, now()]);
  if (c.fee) for (const s of await q<{ id: string }>('select id from seats where cup_id = $1', [c.id])) await payBack(q, s.id);
  await q("update cups set status = 'off' where id = $1", [c.id]); c.status = 'off'; await note(q, 'off', c.id, null, why);
}

export async function leave(q: Q, id: string, me: string) {
  const c = await lock(q, id);
  // a practice cup is nobody else's, so you can walk out of it whenever you like
  if (c?.practice) return void await refresh(q, id, t => { const m = t.all.find(x => (x.status === 'ready' || x.status === 'disputed') && (x.a === me || x.b === me)); if (m) t.decide(m, m.a === me ? m.b : m.a, 'cancelled'); });
  if (c?.status !== 'open') throw new Stop(409, 'started', 'This cup has started, so nobody can leave it any more.');
  if (c.size > 1 && (await q('select 1 from squads where cup_id = $1 and player_id = $2 and captain <> $2', [id, me])).length) throw new Stop(403, 'captain', 'Only your captain can take the team out.');
  await takeOut(q, id, me, 'left');
}

// A cup to learn with: you and 19 practice ghosts, right now. It costs nothing, pays nothing and is not counted anywhere.
export async function practise(q: Q, game: number, me: string) {
  await free(q, me); await onShelf(q, game);
  const [c] = await q<Cup>(`insert into cups (game, day, starts_at, status, practice, created_at) values ($1, 0, $2, 'playing', true, $2) returning ${CUP}`, [game, now()]);
  await q('insert into seats (cup_id, player_id, at) values ($1, $2, $3)', [c.id, me, now()]);
  await start(q, c);
}

const kinds = (q: Q, id: string) => q<Seat>('select s.player_id, p.kind, s.lost_in, s.team_id from seats s join players p on p.id = s.player_id where s.cup_id = $1 order by s.at, s.id', [id]);

// The draw. Eight of the twenty play a first round, and the other twelve go straight to the last 16. After that the winner of one match always meets the winner of its neighbour.
async function start(q: Q, c: Cup) {
  if (c.event) return startEvent(q, c);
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

// The draw of an event. It takes the smallest field everybody fits in, 4, 8, 16 or 32, and nobody real is ever drawn against nobody twice: the empty places are spread over the first round.
// Whatever its size, the last match is always the Final, so a field of 4 begins at the semi-final.
async function startEvent(q: Q, c: Cup) {
  const real = await kinds(q, c.id), field = FIELDS.find(f => f >= real.length)!, half = field / 2, first = FINAL + 1 - Math.log2(field), t = now();
  await seatPractice(q, c.id, field - real.length);
  const seats = await kinds(q, c.id), team = new Map(seats.map(s => [s.player_id, s.team_id]));
  if (seats.length !== field) throw new Error(`event ${c.id} has ${seats.length} seats`);
  await q(`update cups set status = 'playing', full_at = $2 where id = $1`, [c.id, t]); c.status = 'playing';
  const o = shuffle(real.map(s => s.player_id)), others = shuffle([...o.slice(half), ...seats.filter(s => s.kind === 'practice').map(s => s.player_id)]), rows: [number, number, string | null, string | null][] = o.slice(0, half).map((a, i) => [first, i, a, others[i]]);
  for (let r = first + 1; r <= FINAL; r++) for (let i = 0; i < 2 ** (FINAL - r); i++) rows.push([r, i, null, null]);
  await q(`insert into matches (cup_id, game, title, round, slot, a, b, team_a, team_b, code, status, created_at, ready_at)
    select $1::uuid, $2::int, $3::text, r, s, a, b, ta, tb, code, case when a is null then 'waiting' else 'ready' end, $4::timestamptz, case when a is null then null else $4::timestamptz end
    from unnest($5::int[], $6::int[], $7::uuid[], $8::uuid[], $9::uuid[], $10::uuid[], $11::text[]) as x(r, s, a, b, ta, tb, code)`,
    [c.id, c.game, c.title, t, rows.map(r => r[0]), rows.map(r => r[1]), rows.map(r => r[2]), rows.map(r => r[3]), rows.map(r => team.get(r[2] ?? '') ?? null), rows.map(r => team.get(r[3] ?? '') ?? null), rows.map(() => newCode())]);
  await note(q, 'draw', c.id, null, o.join(' '));
  await lineUp(q, c); await settle(q, c);
}
// In a team event everybody behind the two captains belongs to the match as well
const lineUp = async (q: Q, c: Cup) => { if (c.size > 1) for (const s of ['a', 'b']) await q(`insert into lineups (match_id, player_id, side) select m.id, k.player_id, '${s}' from matches m join squads k on k.cup_id = m.cup_id and k.captain = m.${s} where m.cup_id = $1 and m.status in ('waiting', 'ready') on conflict do nothing`, [c.id]); };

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
    if (!this.cup.practice && this.cup.size === 1 && !['practice', 'walkover', 'coin'].includes(how) && (m.said_a || m.said_b)) this.score.push([winner, 1, 0], [loser, 0, 1]);
    if (m.round === FINAL) { this.champion = winner; return; }
    // the first round of an evening cup is played by eight of the twenty, and its winners join the twelve others
    const few = !m.round && !this.cup.event, n = this.all.find(x => x.round === m.round + 1 && x.slot === (few ? m.slot : m.slot >> 1))!, side: Side = !few && m.slot % 2 ? 'b' : 'a';
    n[side] = winner; n[`team_${side}`] = this.seats.get(winner)!.team_id;
    if (n.a && n.b) Object.assign(n, { status: 'ready', ready_at: this.t });
    this.touched.add(n); this.tick(n);
  }

  // play it again: a draw in a cup, or a dispute nobody could settle
  replay(m: Match, why: string) {
    Object.assign(m, { status: 'ready', said_a: null, said_b: null, said_a_at: null, said_b_at: null, practice_says: null, disputed_at: null, again: m.again + 1, again_why: why, ready_at: this.t, play_at: null, asked_at: null, asked_by: null, code: newCode() });
    this.touched.add(m); this.log.push(['again', m, why]);
  }

  dispute(m: Match, what: string) { Object.assign(m, { status: 'disputed', disputed_at: this.t }); this.touched.add(m); this.log.push(['disputed', m, what]); }

  // both have answered
  compare(m: Match) {
    const s = `${m.said_a} ${m.said_b}`;
    if (s === 'won lost') return this.decide(m, m.a, 'agreed');
    if (s === 'lost won') return this.decide(m, m.b, 'agreed');
    if (s === 'draw draw') return this.cup ? this.replay(m, 'draw') : this.decide(m, null, 'draw');
    if (!this.cup) return this.decide(m, null, 'disagreed');
    this.dispute(m, s);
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
      // a real prize is never won by chance: the owner looks at it
      if (this.cup.gift) return this.dispute(m, 'nobody answered');
      return this.decide(m, bot ? m[bot] : randomInt(2) ? m.a : m.b, 'late');
    }
    if (bot) {
      // the practice ghost was told to disagree, so the practice referee finds for the visitor
      if (since(sent[me]) < WATCHES) { if (since(m.disputed_at) >= ALONE_IN) this.decide(m, m[bot], 'late'); return; }
      const mine = m[`said_${me}`];
      return mine === 'draw' ? this.replay(m, 'draw') : this.decide(m, mine === 'won' ? m[me] : m[bot], 'referee');
    }
    if (since(m.disputed_at) < REFEREE_IN || this.cup?.gift) return;
    // no referee came. Whoever sent a recording when the other did not goes through, otherwise they play again
    if (!sent.a !== !sent.b) return this.decide(m, sent.a ? m.a : m.b, 'proof');
    if (m.again < REPLAYS) return this.replay(m, 'referee');
    this.decide(m, randomInt(2) ? m.a : m.b, 'coin');
  }

  async save() {
    const { q, cup } = this;
    for (const m of this.touched) await q(
      `update matches set a = $2, b = $3, code = $4, status = $5, said_a = $6, said_b = $7, said_a_at = $8, said_b_at = $9, practice_says = $10, winner = $11, how = $12, again = $13, again_why = $14, ready_at = $15, disputed_at = $16, decided_at = $17, stream_a = $18, stream_b = $19, play_at = $20, asked_at = $21, asked_by = $22, team_a = $23, team_b = $24 where id = $1`,
      [m.id, m.a, m.b, m.code, m.status, m.said_a, m.said_b, m.said_a_at, m.said_b_at, m.practice_says, m.winner, m.how, m.again, m.again_why, m.ready_at, m.disputed_at, m.decided_at, m.stream_a, m.stream_b, m.play_at, m.asked_at, m.asked_by, m.team_a, m.team_b]);
    if (this.log.length) await q('insert into events (cup_id, match_id, what, detail, at) select $1::uuid, m, w, d, $2::timestamptz from unnest($3::uuid[], $4::text[], $5::text[]) as x(m, w, d)', [cup?.id ?? null, this.t, this.log.map(l => l[1].id), this.log.map(l => l[0]), this.log.map(l => l[2])]);
    if (!cup) return;
    if (this.touched.size) await lineUp(q, cup);
    if (this.out.size) await q('update seats set lost_in = x.r from unnest($2::uuid[], $3::int[]) as x(p, r) where cup_id = $1 and player_id = x.p', [cup.id, [...this.out.keys()], [...this.out.values()]]);
    for (const [p, w, l] of this.score) await q('insert into records as r (player_id, game, won, lost) values ($1, $2, $3, $4) on conflict (player_id, game) do update set won = r.won + excluded.won, lost = r.lost + excluded.lost', [p, cup.game, w, l]);
    if (this.champion) {
      const w = this.champion;
      await q(`update cups set status = 'won', winner = $2, won_at = $3 where id = $1`, [cup.id, w, this.t]); cup.status = 'won'; cup.winner = w;
      // the prize that was set before anybody came in. In a team everybody gets it
      const won = cup.size > 1 ? (await q<{ player_id: string }>('select player_id from squads where cup_id = $1 and captain = $2', [cup.id, w])).map(p => p.player_id) : [w];
      if (cup.prize && won.length && !this.practice(w)) await move(q, `prize:${cup.id}`, 'prize', cup.id, [['mint', -cup.prize * won.length], ...won.map((p): [string, number] => [purse(p), cup.prize])]);
      await note(q, 'won', cup.id, null, w);
    }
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

// Brings a cup up to date. A cup whose time has come starts if at least two people are in it. Somebody who waited alone is told, and the cup moves to its next time.
export async function refresh(q: Q, id: string, work?: (t: Table) => void | Promise<void>) {
  const c = await lock(q, id);
  if (c?.status === 'open' && c.starts_at.getTime() <= now().getTime()) {
    const seats = await kinds(q, id);
    if (c.event) { if (seats.length >= c.least) await start(q, c); else await callOff(q, c, 'few'); }
    else if (seats.length > 1) await start(q, c);
    else { if (seats[0]) await takeOut(q, id, seats[0].player_id, 'alone'); c.starts_at = startOf(c.day); await q('update cups set starts_at = $2 where id = $1', [id, c.starts_at]); }
  }
  if (c) await settle(q, c, work);
  return c;
}

// The same for a free match. It is never in dispute: if the two answers differ, it just does not count.
export async function refreshFriendly(q: Q, id: string, work: (t: Table) => void | Promise<void> = () => {}) {
  const [m] = await q<Match>('select * from matches where id = $1 and cup_id is null for update', [id]);
  if (!m) return null;
  const seats = await q<Seat>('select id as player_id, kind, null::smallint as lost_in, null::uuid as team_id from players where id = any($1::uuid[])', [[m.a, m.b].filter(Boolean)]);
  const t = new Table(q, null, [m], seats);
  await work(t); t.tick(m); await t.save();
  return m;
}

// In a practice cup you can jump to the final to see how a cup ends.
export const skip = (q: Q, id: string, me: string) => refresh(q, id, t => {
  if (!t.cup?.practice) throw new Stop(409, 'others', 'Only a practice cup can be skipped.');
  for (let go = 0; go < FINAL; go++) { const m = t.all.find(x => x.status === 'ready' && (x.a === me || x.b === me)); if (!m || m.round === FINAL) return; t.decide(m, me, 'skipped'); }
});
