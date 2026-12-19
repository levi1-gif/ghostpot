import type { Link } from '../lib/links.ts';
import { HERE, unkeep } from '../lib/stream.ts';
import type { Backed, Backing, CupView, Face, InviteView, MatchView, OwnerView, PlayView, PlayerView, RankRow, RanksView, WaitingRow, WalletView, WatchView } from '../lib/views.ts';
import { ENTRY, GAMES, prizeOf } from '../lib/data.ts';
import { answeredAfter, canAir, shown } from './air.ts';
import { DAY, HOUR, SECOND, now } from './clock.ts';
import { FINAL, backable, cupOf, friendliesOf, isOn, kickoff, lateAt, openCups, refresh, refreshFriendly, type Match } from './cups.ts';
import type { Db, Q } from './db.ts';
import { UNIT, balance, history, player as purse } from './money.ts';
import { linksOf, type Who } from './players.ts';
import { Stop } from './stop.ts';

const RECORD = '(select coalesce(sum(won), 0)::int from records where player_id = p.id) as won, (select coalesce(sum(lost), 0)::int from records where player_id = p.id) as lost';
const ago = (ms: number) => new Date(now().getTime() - ms);

// One match the way one of its players sees it. What the other player answered is never in here until the match is settled.
async function asSeen(q: Q, m: Match, me: string): Promise<MatchView> {
  const side = m.a === me ? 'a' : 'b', foe = m[side === 'a' ? 'b' : 'a'], [p] = foe ? await q(`select name, look, kind, ${RECORD} from players p where id = $1`, [foe]) : [];
  // the in-game name is only here while the two of them have a match to play
  const on = m.status === 'ready' || m.status === 'disputed', [t] = on && foe ? await q<{ tag: string }>('select tag from tags where player_id = $1 and game = $2', [foe, m.game]) : [];
  const [c] = m.cup_id ? await q<{ practice: boolean; n: number }>("select c.practice, (select count(*)::int from seats s join players p on p.id = s.player_id where s.cup_id = c.id and p.kind <> 'practice') as n from cups c where c.id = $1", [m.cup_id]) : [];
  const timed = on && !!c && !c.practice && !!m.ready_at;
  const sent = await q<{ kind: 'score' | 'recording' }>('select kind from proofs where match_id = $1 and player_id = $2 and again = $3', [m.id, me, m.again]);
  const end = m.status === 'decided' ? (m.winner ? (m.winner === me ? 'won' : 'lost') : 'draw') : m.status === 'void' ? 'void' : null;
  return {
    id: m.id, friend: !m.cup_id, game: m.game, round: m.round, code: m.code, invite: m.invite, again: m.again, why: m.again_why, status: m.status,
    them: p ? { name: p.name, look: p.look, won: p.won, lost: p.lost, practice: p.kind === 'practice' } : null,
    said: m[`said_${side}`], answered: !!foe && !!m[`said_${side === 'a' ? 'b' : 'a'}`], score: sent.some(s => s.kind === 'score'), recording: sent.some(s => s.kind === 'recording'),
    live: unkeep(m[`stream_${side}`]), end, how: end ? m.how : null, final: !!m.cup_id && m.round === FINAL,
    playAt: m.play_at?.toISOString() ?? null, asked: m.asked_at ? { at: m.asked_at.toISOString(), mine: m.asked_by === me } : null,
    practice: !!c?.practice, tag: t?.tag ?? null, from: timed ? kickoff(m).toISOString() : null, by: timed ? lateAt(m).toISOString() : null, prize: c && !c.practice ? prizeOf(c.n) : 0
  };
}

// look: the friend match the player has opened from their diary, instead of whatever is on now
export async function playOf({ q, tx }: Db, me: Who, look?: string | null): Promise<PlayView> {
  const was = await cupOf(q, me.id), diary = await friendliesOf(q, me.id);
  if (was) await tx(t => refresh(t, was.id));
  for (const m of diary) if (isOn(m)) await tx(t => refreshFriendly(t, m.id));
  const still = diary.length ? await friendliesOf(q, me.id) : [], opened = still.find(m => m.id === look) ?? null, cup = opened ? null : was && await cupOf(q, me.id), left = cup ? null : opened ?? still.find(isOn) ?? null;
  const [on] = cup ? await q<Match>("select * from matches where cup_id = $1 and (a = $2 or b = $2) and status in ('waiting', 'ready', 'disputed')", [cup.id, me.id]) : left ? [left] : [];
  // walking away, skipping ahead and empty places have no result to show, unless the empty place was in the final
  const [last] = await q<Match>("select * from matches where (a = $1 or b = $1) and status in ('decided', 'void') and how not in ('skipped', 'cancelled') and (how <> 'walkover' or round = $3) and decided_at > $2 order by decided_at desc, round desc limit 1", [me.id, ago(DAY), FINAL]);
  const people = cup ? (await q<{ n: number }>("select count(*)::int as n from seats s join players p on p.id = s.player_id where s.cup_id = $1 and p.kind <> 'practice'", [cup.id]))[0].n : 0;
  const [came] = cup || on ? [] : await q<{ what: string; game: number; at: Date }>("select e.what, c.game, e.at from events e join cups c on c.id = e.cup_id where e.detail = $1 and e.what in ('entered', 'alone') order by e.id desc limit 1", [me.id]);
  return {
    air: canAir(), balance: await balance(q, purse(me.id)),
    cup: cup && { id: cup.id, game: cup.game, day: cup.day, startsAt: cup.starts_at.toISOString(), status: cup.status, taken: people, practice: cup.practice },
    match: on ? await asSeen(q, on, me.id) : null, last: last ? await asSeen(q, last, me.id) : null,
    later: await Promise.all(still.filter(m => m !== left).map(m => asSeen(q, m, me.id))),
    alone: came?.what === 'alone' && came.at > ago(12 * HOUR) ? came.game : null
  };
}

export async function inviteOf(q: Q, invite: string, me: Who | null): Promise<InviteView> {
  const [m] = await q('select m.game, m.status, m.play_at, p.id, p.name, p.look from matches m join players p on p.id = m.a where m.invite = $1', [invite]);
  if (!m || m.status === 'void') throw new Stop(404, 'gone', 'This invite has been cancelled.');
  return { from: { name: m.name, look: m.look, practice: false }, game: m.game, mine: m.id === me?.id, open: m.status === 'waiting', playAt: m.play_at?.toISOString() ?? null };
}

// The cups being played move on whenever anybody looks, at most once every ten seconds.
let swept = 0;
async function sweep({ q, tx }: Db) {
  const t = now().getTime(); if (Math.abs(t - swept) < 10 * SECOND) return;
  swept = t;
  // a picture sent as proof is only needed while a result can still be argued about
  await q("update proofs set body = null, link = null where (body is not null or link is not null) and at < $1", [ago(7 * DAY)]);
  await q('delete from chat where at < $1', [ago(7 * DAY)]);
  for (const c of await q<{ id: string }>("select id from cups where status = 'playing' and not practice")) await tx(x => refresh(x, c.id));
}

// Every cup taking entries, and the people who are already in one.
export async function cupsNow(db: Db, me: Who | null): Promise<{ cups: CupView[]; waiting: WaitingRow[] }> {
  const { q, tx } = db; await sweep(db);
  const open = await q<{ id: string; due: boolean }>("select id, starts_at <= $1 as due from cups where status = 'open'", [now()]);
  for (const c of open) if (c.due) await tx(t => refresh(t, c.id));
  if (open.length < 15 || open.some(c => c.due)) await tx(openCups);
  const rows = await q(`select c.id, c.game, c.day, c.starts_at, p.id as who, p.name, p.look, p.kind, ${RECORD} from cups c left join seats s on s.cup_id = c.id left join players p on p.id = s.player_id where c.status = 'open' order by c.day, c.game, s.at desc`);
  const all: (CupView & { in: typeof rows })[] = [];
  for (const r of rows) {
    let c = all.find(x => x.id === r.id);
    if (!c) all.push(c = { id: r.id, game: r.game, day: r.day, startsAt: r.starts_at.toISOString(), status: 'open', taken: 0, practice: false, in: [] });
    if (r.who) { c.taken++; c.in.push(r); }
  }
  const face = (c: CupView, p: (typeof rows)[number]): WaitingRow => ({ cup: c.id, game: c.game, day: c.day, taken: c.taken, name: p.name, look: p.look, won: p.won, lost: p.lost, practice: p.kind === 'practice' });
  return { cups: all.map(({ in: _, ...c }) => c), waiting: all.flatMap(c => c.in.filter(p => p.who !== me?.id).map(p => face(c, p))).sort((a, b) => b.taken - a.taken).slice(0, 24) };
}

export async function ranks(q: Q, game: number, me: Who | null): Promise<RanksView> {
  const rows = await q<RankRow & { id: string }>(
    `select * from (select p.id, p.name, p.look, sum(r.won)::int as won, sum(r.lost)::int as lost, (rank() over (order by sum(r.won) desc, sum(r.lost)))::int as place,
      exists (select 1 from seats s join cups c on c.id = s.cup_id where s.player_id = p.id and c.status = 'open' and ($1::int < 0 or c.game = $1::int)) as waiting
      from records r join players p on p.id = r.player_id where p.closed_at is null and ($1::int < 0 or r.game = $1::int) group by p.id having sum(r.won) + sum(r.lost) > 0) x where place <= 25 or id = $2::uuid order by won desc, lost, name`, [game, me?.id ?? null]);
  const strip = ({ id: _, ...r }: RankRow & { id: string }): RankRow => r, mine = rows.find(r => r.id === me?.id);
  return { top: rows.filter(r => r.place <= 25).slice(0, 25).map(strip), me: mine ? strip(mine) : null };
}

// One player's page. Practice ghosts and closed accounts have none. Nothing here says who somebody is, except the links they added themselves.
export async function playerPage(q: Q, name: string): Promise<PlayerView | null> {
  const [p] = await q<{ id: string; name: string; look: string; kind: Who['kind']; created_at: Date }>("select id, name, look, kind, created_at from players where lower(name) = lower($1) and closed_at is null and kind <> 'practice'", [name]);
  if (!p) return null;
  const rec = await q<{ game: number; won: number; lost: number }>('select game, won, lost from records where player_id = $1', [p.id]), games = GAMES.map((_, i) => { const r = rec.find(x => x.game === i); return { won: r?.won ?? 0, lost: r?.lost ?? 0 }; });
  const board = await ranks(q, -1, { ...p, owner: false }), cups = await q<{ game: number; won_at: Date }>('select game, won_at from cups where winner = $1 and not practice order by won_at desc', [p.id]);
  // the same matches the record counts, see decide in cups.ts. One against somebody whose account has been closed is left out
  const matches = await q(`select m.winner = $1 as won, m.game, m.round, m.decided_at, o.name, o.look from matches m join cups c on c.id = m.cup_id join players o on o.id = case when m.a = $1 then m.b else m.a end
    where (m.a = $1 or m.b = $1) and not c.practice and m.status = 'decided' and m.winner is not null and m.how not in ('practice', 'walkover', 'coin') and (m.said_a is not null or m.said_b is not null) and o.kind <> 'practice' and o.closed_at is null
    order by m.decided_at desc, m.round desc limit 8`, [p.id]);
  const [seat] = await q<{ game: number; day: number }>("select c.game, c.day from seats s join cups c on c.id = s.cup_id where s.player_id = $1 and c.status = 'open'", [p.id]);
  const [live] = await q(`select 1 from matches m where m.status = 'ready' and ((m.a = $1 and ${shown('a', 2)} is not null) or (m.b = $1 and ${shown('b', 2)} is not null)) limit 1`, [p.id, answeredAfter()]);
  return {
    name: p.name, look: p.look, guest: p.kind === 'guest', since: p.created_at.toISOString(), links: await linksOf(q, p.id), won: games.reduce((n, g) => n + g.won, 0), lost: games.reduce((n, g) => n + g.lost, 0), place: board.me?.place ?? null,
    cups: cups.map(c => ({ game: c.game, at: c.won_at.toISOString() })), games, in: seat ?? null, live: !!live,
    matches: matches.map(m => ({ won: m.won, game: m.game, round: m.round, at: m.decided_at.toISOString(), them: { name: m.name, look: m.look, practice: false } }))
  };
}

export async function wallet(q: Q, me: Who): Promise<WalletView> {
  const b = await balance(q, purse(me.id));
  return { balance: b, canTopUp: b < ENTRY, lines: (await history(q, purse(me.id))).map(l => ({ ...l, coins: Number(l.coins), at: l.at.toISOString() })) };
}

export async function watch(db: Db, me: Who | null): Promise<WatchView> {
  const { cups } = await cupsNow(db, me), { q } = db, rows = await q(
    `select * from (select m.id, m.game, m.round, m.cup_id is null as friend, m.status, m.decided_at, m.ready_at, ${shown('a', 2)} as stream_a, ${shown('b', 2)} as stream_b, m.winner = m.a as a_won, m.winner is not null as won, a.name as an, a.look as al, a.kind as ak, b.name as bn, b.look as bl, b.kind as bk
     from matches m join players a on a.id = m.a join players b on b.id = m.b
     where (m.stream_a is not null or m.stream_b is not null) and (m.status in ('ready', 'disputed') or (m.status = 'decided' and m.decided_at > $1))) x
     where stream_a is not null or stream_b is not null order by status = 'ready' desc, round desc, coalesce(decided_at, ready_at) desc limit 12`, [ago(7 * DAY), answeredAfter()]);
  const face = (name: string, look: string, kind: string): Face => ({ name, look, practice: kind === 'practice' });
  const shows = rows.flatMap(r => (['a', 'b'] as const).flatMap(s => {
    const stream = unkeep(r[`stream_${s}`]), live = r.status === 'ready', both = r.stream_a === HERE && r.stream_b === HERE;
    if (both && s === 'b') return [];   // the two screens are one show
    // a Twitch channel shows whatever is on now, so only a YouTube video can be watched again afterwards
    return stream && (live || stream.site === 'youtube') ? [{ id: r.id + s, match: r.id as string, game: r.game as number, round: r.round as number, friend: r.friend as boolean, live, stream, from: s, both, a: face(r.an, r.al, r.ak), b: face(r.bn, r.bl, r.bk), winner: r.won ? (r.a_won ? 'a' as const : 'b' as const) : null }] : [];
  }));
  const won = await q("select c.game, c.won_at, p.name, p.look, p.kind from cups c join players p on p.id = c.winner where c.status = 'won' and not c.practice and p.kind <> 'practice' order by c.won_at desc limit 5");
  const open = (await q<Match & Record<string, string>>("select m.*, a.name as an, a.look as al, b.name as bn, b.look as bl from matches m join cups c on c.id = m.cup_id join players a on a.id = m.a join players b on b.id = m.b where c.status = 'playing' and not c.practice and m.status = 'ready' and a.kind <> 'practice' and b.kind <> 'practice' order by m.round desc, m.ready_at limit 200")).filter(backable).slice(0, 12);
  const behind = open.length ? await q<{ match_id: string; side: 'a' | 'b'; n: number; mine: boolean }>('select match_id, side, sum(coins)::int as n, coalesce(bool_or(player_id = $2::uuid), false) as mine from backs where match_id = any($1::uuid[]) group by match_id, side', [open.map(m => m.id), me?.id ?? null]) : [];
  const put = (m: Match, s: 'a' | 'b') => behind.find(x => x.match_id === m.id && x.side === s);
  const backing: Backing[] = open.map(m => ({ match: m.id, game: m.game, round: m.round, until: kickoff(m).toISOString(), a: { ...face(m.an, m.al, ''), coins: put(m, 'a')?.n ?? 0 }, b: { ...face(m.bn, m.bl, ''), coins: put(m, 'b')?.n ?? 0 }, mine: put(m, 'a')?.mine ? 'a' : put(m, 'b')?.mine ? 'b' : null }));
  const backed: Backed[] = me ? (await q(`select k.match_id, k.side, k.coins, k.paid, m.game, a.name as an, b.name as bn, m.winner = m.a as a_won, m.winner is not null as won from backs k join matches m on m.id = k.match_id join players a on a.id = m.a join players b on b.id = m.b where k.player_id = $1 and k.at > $2 order by k.at desc limit 10`, [me.id, ago(DAY)])).map(r => ({ match: r.match_id, game: r.game, a: r.an, b: r.bn, side: r.side, coins: r.coins, paid: r.paid, winner: r.won ? (r.a_won ? 'a' : 'b') : null })) : [];
  return { air: canAir(), shows, champions: won.map(r => ({ game: r.game as number, at: (r.won_at as Date).toISOString(), ...face(r.name, r.look, r.kind) })), cups, backing, backed };
}

// Everything only the owner sees. Emails are not in here: each one has to be asked for, and the asking is written down.
export async function ownerRoom(q: Q): Promise<OwnerView> {
  const fights = await q(
    `select m.id, m.game, m.round, m.code, m.said_a, m.said_b, m.disputed_at, m.again, (select json_agg(json_build_object('id', p.id, 'side', case when p.player_id = m.a then 'a' else 'b' end, 'kind', p.kind, 'link', p.link) order by p.kind desc) from proofs p where p.match_id = m.id and p.again = m.again) as proofs
     from matches m join players a on a.id = m.a join players b on b.id = m.b where m.status = 'disputed' and a.kind <> 'practice' and b.kind <> 'practice' order by m.disputed_at`);
  const [m] = await q(`select (-coalesce(sum(amount) filter (where account = 'mint'), 0))::bigint as made, coalesce(sum(amount) filter (where account = 'house'), 0)::bigint as fees, coalesce(sum(amount) filter (where account like 'cup:%' or account like 'match:%'), 0)::bigint as pots, coalesce(sum(amount) filter (where account like 'player:%'), 0)::bigint as players, coalesce(sum(amount) filter (where account = 'bank'), 0)::bigint as bank, coalesce(sum(amount), 0)::bigint as off from lines`);
  const people = await q(`select p.id, p.name, p.look, p.kind, p.created_at, p.closed_at, (select json_agg(json_build_object('site', site, 'name', name) order by site) from links where player_id = p.id) as links, ${RECORD}, coalesce((select sum(amount) from lines where account = 'player:' || p.id), 0)::bigint as held from players p where p.kind <> 'practice' order by p.created_at desc limit 100`);
  const live = (await q(`select m.id, m.game, ${shown('a', 1)} as stream_a, ${shown('b', 1)} as stream_b, a.name as an, b.name as bn from matches m join players a on a.id = m.a join players b on b.id = m.b where m.stream_a is not null or m.stream_b is not null order by m.ready_at desc limit 60`, [answeredAfter()])).filter(l => l.stream_a || l.stream_b).slice(0, 20);
  return {
    fights: fights.map(f => ({ id: f.id, game: f.game, round: f.round, code: f.code, a: f.said_a, b: f.said_b, again: f.again, since: f.disputed_at.toISOString(), proofs: f.proofs ?? [] })),
    money: { made: m.made / UNIT, fees: m.fees / UNIT, pots: m.pots / UNIT, players: m.players / UNIT, bank: m.bank / UNIT, off: m.off / UNIT },
    people: people.map(p => ({ id: p.id, name: p.name, look: p.look, kind: p.kind, since: p.created_at.toISOString(), won: p.won, lost: p.lost, balance: p.held / UNIT, closed: !!p.closed_at, links: p.links ?? [] })),
    live: live.map(l => ({ id: l.id, game: l.game, names: [l.an, l.bn], links: [l.stream_a, l.stream_b].map(unkeep).filter(x => x !== null) }))
  };
}
export async function unmask(q: Q, owner: string, id: string) {
  const [p] = await q<{ email: string }>('select email from people where player_id = $1', [id]);
  if (!p) throw new Stop(404, 'guest', 'This is a guest, so there is no account behind it.');
  await q('insert into looks (owner_id, player_id, at) values ($1, $2, $3)', [owner, id, now()]);
  return { email: p.email };
}
