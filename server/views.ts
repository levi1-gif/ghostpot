import { unkeep } from '../lib/stream.ts';
import type { CupView, Face, InviteView, MatchView, OwnerView, PlayView, RankRow, RanksView, WaitingRow, WalletView, WatchView } from '../lib/views.ts';
import { ENTRY } from '../lib/data.ts';
import { DAY, now } from './clock.ts';
import { FINAL, cupOf, friendliesOf, isOn, openCups, refresh, refreshFriendly, type Match } from './cups.ts';
import type { Db, Q } from './db.ts';
import { UNIT, balance, history, player as purse } from './money.ts';
import type { Who } from './players.ts';
import { Stop } from './stop.ts';

const RECORD = '(select coalesce(sum(won), 0)::int from records where player_id = p.id) as won, (select coalesce(sum(lost), 0)::int from records where player_id = p.id) as lost';
const ago = (ms: number) => new Date(now().getTime() - ms);

// One match the way one of its players sees it. What the other player answered is never in here until the match is settled.
async function asSeen(q: Q, m: Match, me: string): Promise<MatchView> {
  const side = m.a === me ? 'a' : 'b', foe = m[side === 'a' ? 'b' : 'a'], [p] = foe ? await q(`select name, look, kind, ${RECORD} from players p where id = $1`, [foe]) : [];
  const sent = await q<{ kind: 'score' | 'recording' }>('select kind from proofs where match_id = $1 and player_id = $2 and again = $3', [m.id, me, m.again]);
  const end = m.status === 'decided' ? (m.winner ? (m.winner === me ? 'won' : 'lost') : 'draw') : m.status === 'void' ? 'void' : null;
  return {
    id: m.id, friend: !m.cup_id, game: m.game, round: m.round, code: m.code, invite: m.invite, again: m.again, why: m.again_why, status: m.status,
    them: p ? { name: p.name, look: p.look, won: p.won, lost: p.lost, practice: p.kind === 'practice' } : null,
    said: m[`said_${side}`], answered: !!foe && !!m[`said_${side === 'a' ? 'b' : 'a'}`], score: sent.some(s => s.kind === 'score'), recording: sent.some(s => s.kind === 'recording'),
    live: unkeep(m[`stream_${side}`]), end, how: end ? m.how : null, final: !!m.cup_id && m.round === FINAL,
    playAt: m.play_at?.toISOString() ?? null, asked: m.asked_at ? { at: m.asked_at.toISOString(), mine: m.asked_by === me } : null
  };
}

// look: the friend match the player has opened from their diary, instead of whatever is on now
export async function playOf({ q, tx }: Db, me: Who, look?: string | null): Promise<PlayView> {
  const was = await cupOf(q, me.id), diary = await friendliesOf(q, me.id);
  if (was) await tx(t => refresh(t, was.id));
  for (const m of diary) if (isOn(m)) await tx(t => refreshFriendly(t, m.id));
  const still = diary.length ? await friendliesOf(q, me.id) : [], opened = still.find(m => m.id === look) ?? null, cup = opened ? null : was && await cupOf(q, me.id), left = cup ? null : opened ?? still.find(isOn) ?? null;
  const [on] = cup ? await q<Match>("select * from matches where cup_id = $1 and (a = $2 or b = $2) and status in ('waiting', 'ready', 'disputed')", [cup.id, me.id]) : left ? [left] : [];
  // walking away and skipping ahead have no result to show
  const [last] = await q<Match>("select * from matches where (a = $1 or b = $1) and status in ('decided', 'void') and how not in ('skipped', 'cancelled') and decided_at > $2 order by decided_at desc limit 1", [me.id, ago(DAY)]);
  const seats = cup ? (await q<{ n: number; real: number }>("select count(*)::int as n, (count(*) filter (where p.kind <> 'practice' and s.lost_in is null))::int as real from seats s join players p on p.id = s.player_id where s.cup_id = $1", [cup.id]))[0] : null;
  return {
    balance: await balance(q, purse(me.id)),
    cup: cup && seats && { id: cup.id, game: cup.game, day: cup.day, startsAt: cup.starts_at.toISOString(), status: cup.status, taken: seats.n, real: seats.real },
    match: on ? await asSeen(q, on, me.id) : null, last: last ? await asSeen(q, last, me.id) : null,
    later: await Promise.all(still.filter(m => m !== left).map(m => asSeen(q, m, me.id)))
  };
}

export async function inviteOf(q: Q, invite: string, me: Who | null): Promise<InviteView> {
  const [m] = await q('select m.game, m.status, m.play_at, p.id, p.name, p.look from matches m join players p on p.id = m.a where m.invite = $1', [invite]);
  if (!m || m.status === 'void') throw new Stop(404, 'gone', 'This invite has been cancelled.');
  return { from: { name: m.name, look: m.look, practice: false }, game: m.game, mine: m.id === me?.id, open: m.status === 'waiting', playAt: m.play_at?.toISOString() ?? null };
}

// The cups whose practice ghosts are shown on the Join page, in the order the page was designed with. Real people always come before them.
const SHOWN = [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [1, 1], [4, 1]];

export async function cupsNow({ q, tx }: Db, me: Who | null): Promise<{ cups: CupView[]; waiting: WaitingRow[] }> {
  const open = await q<{ id: string; due: boolean }>("select id, starts_at <= $1 as due from cups where status = 'open'", [now()]);
  for (const c of open) if (c.due) await tx(t => refresh(t, c.id));
  if (open.length < 15 || open.some(c => c.due)) await tx(openCups);
  const rows = await q(`select c.id, c.game, c.day, c.starts_at, p.id as who, p.name, p.look, p.kind, ${RECORD} from cups c left join seats s on s.cup_id = c.id left join players p on p.id = s.player_id where c.status = 'open' order by c.day, c.game, s.at desc`);
  const all: (CupView & { in: typeof rows })[] = [];
  for (const r of rows) {
    let c = all.find(x => x.id === r.id);
    if (!c) all.push(c = { id: r.id, game: r.game, day: r.day, startsAt: r.starts_at.toISOString(), status: 'open', taken: 0, real: 0, in: [] });
    if (r.who) { c.taken++; if (r.kind !== 'practice') c.real++; c.in.push(r); }
  }
  const face = (c: CupView, p: (typeof rows)[number]): WaitingRow => ({ cup: c.id, game: c.game, day: c.day, taken: c.taken, name: p.name, look: p.look, won: p.won, lost: p.lost, practice: p.kind === 'practice' });
  const real = all.flatMap(c => c.in.filter(p => p.kind !== 'practice' && p.who !== me?.id).map(p => face(c, p))).slice(0, 12), used = new Set<string>();
  const bots = SHOWN.flatMap(([g, d]) => {
    const c = all.find(x => x.game === g && x.day === d), p = c?.in.filter(x => x.kind === 'practice' && !used.has(x.who)).sort((a, b) => b.won - a.won)[0];
    if (!c || !p) return [];
    used.add(p.who); return [face(c, p)];
  });
  return { cups: all.map(({ in: _, ...c }) => c), waiting: [...real, ...bots] };
}

export async function ranks(q: Q, game: number, me: Who | null): Promise<RanksView> {
  const rows = await q<RankRow & { id: string }>(
    `select * from (select p.id, p.name, p.look, p.kind = 'practice' as practice, sum(r.won)::int as won, sum(r.lost)::int as lost, (rank() over (order by sum(r.won) desc, sum(r.lost)))::int as place,
      exists (select 1 from seats s join cups c on c.id = s.cup_id where s.player_id = p.id and c.status = 'open' and ($1::int < 0 or c.game = $1::int)) as waiting
      from records r join players p on p.id = r.player_id where $1::int < 0 or r.game = $1::int group by p.id having sum(r.won) + sum(r.lost) > 0) x where place <= 25 or id = $2::uuid order by won desc, lost, name`, [game, me?.id ?? null]);
  const strip = ({ id: _, ...r }: RankRow & { id: string }): RankRow => r, mine = rows.find(r => r.id === me?.id);
  return { top: rows.filter(r => r.place <= 25).slice(0, 25).map(strip), me: mine ? strip(mine) : null };
}

export async function wallet(q: Q, me: Who): Promise<WalletView> {
  const b = await balance(q, purse(me.id));
  return { balance: b, canTopUp: b < ENTRY, lines: (await history(q, purse(me.id))).map(l => ({ ...l, coins: Number(l.coins), at: l.at.toISOString() })) };
}

export async function watch(db: Db, me: Who | null): Promise<WatchView> {
  const { q } = db, rows = await q(
    `select m.id, m.game, m.round, m.cup_id is null as friend, m.status, m.stream_a, m.stream_b, m.winner = m.a as a_won, m.winner is not null as won, a.name as an, a.look as al, a.kind as ak, b.name as bn, b.look as bl, b.kind as bk
     from matches m join players a on a.id = m.a join players b on b.id = m.b
     where (m.stream_a is not null or m.stream_b is not null) and (m.status in ('ready', 'disputed') or (m.status = 'decided' and m.decided_at > $1)) order by m.status = 'ready' desc, m.round desc, coalesce(m.decided_at, m.ready_at) desc limit 12`, [ago(7 * DAY)]);
  const face = (name: string, look: string, kind: string): Face => ({ name, look, practice: kind === 'practice' });
  const shows = rows.flatMap(r => (['a', 'b'] as const).flatMap(s => {
    const stream = unkeep(r[`stream_${s}`]), live = r.status === 'ready';
    // a Twitch channel shows whatever is on now, so only a YouTube video can be watched again afterwards
    return stream && (live || stream.site === 'youtube') ? [{ id: r.id + s, match: r.id as string, game: r.game as number, round: r.round as number, friend: r.friend as boolean, live, stream, from: s, a: face(r.an, r.al, r.ak), b: face(r.bn, r.bl, r.bk), winner: r.won ? (r.a_won ? 'a' as const : 'b' as const) : null }] : [];
  }));
  const won = await q("select c.game, c.won_at, p.name, p.look, p.kind from cups c join players p on p.id = c.winner where c.status = 'won' order by c.won_at desc limit 5");
  return { shows, champions: won.map(r => ({ game: r.game as number, at: (r.won_at as Date).toISOString(), ...face(r.name, r.look, r.kind) })), cups: (await cupsNow(db, me)).cups };
}

// Everything only the owner sees. Real names are not in here: each one has to be asked for, and the asking is written down.
export async function ownerRoom(q: Q): Promise<OwnerView> {
  const fights = await q(
    `select m.id, m.game, m.round, m.code, m.said_a, m.said_b, m.disputed_at, m.again, (select json_agg(json_build_object('id', p.id, 'side', case when p.player_id = m.a then 'a' else 'b' end, 'kind', p.kind, 'link', p.link) order by p.kind desc) from proofs p where p.match_id = m.id and p.again = m.again) as proofs
     from matches m join players a on a.id = m.a join players b on b.id = m.b where m.status = 'disputed' and a.kind <> 'practice' and b.kind <> 'practice' order by m.disputed_at`);
  const [m] = await q(`select (-coalesce(sum(amount) filter (where account = 'mint'), 0))::bigint as made, coalesce(sum(amount) filter (where account = 'house'), 0)::bigint as fees, coalesce(sum(amount) filter (where account like 'cup:%'), 0)::bigint as pots, coalesce(sum(amount) filter (where account like 'player:%'), 0)::bigint as players, coalesce(sum(amount) filter (where account = 'bank'), 0)::bigint as bank, coalesce(sum(amount), 0)::bigint as off from lines`);
  const people = await q(`select p.id, p.name, p.look, p.kind, p.created_at, ${RECORD}, coalesce((select sum(amount) from lines where account = 'player:' || p.id), 0)::bigint as held from players p where p.kind <> 'practice' order by p.created_at desc limit 100`);
  const live = await q('select m.id, m.game, m.stream_a, m.stream_b, a.name as an, b.name as bn from matches m join players a on a.id = m.a join players b on b.id = m.b where m.stream_a is not null or m.stream_b is not null order by m.ready_at desc limit 20');
  return {
    fights: fights.map(f => ({ id: f.id, game: f.game, round: f.round, code: f.code, a: f.said_a, b: f.said_b, again: f.again, since: f.disputed_at.toISOString(), proofs: f.proofs ?? [] })),
    money: { made: m.made / UNIT, fees: m.fees / UNIT, pots: m.pots / UNIT, players: m.players / UNIT, bank: m.bank / UNIT, off: m.off / UNIT },
    people: people.map(p => ({ id: p.id, name: p.name, look: p.look, kind: p.kind, since: p.created_at.toISOString(), won: p.won, lost: p.lost, balance: p.held / UNIT })),
    live: live.map(l => ({ id: l.id, game: l.game, names: [l.an, l.bn], links: [l.stream_a, l.stream_b].map(unkeep).filter(x => x !== null) }))
  };
}
export async function unmask(q: Q, owner: string, id: string) {
  const [p] = await q<{ email: string; real_name: string | null }>('select email, real_name from people where player_id = $1', [id]);
  if (!p) throw new Stop(404, 'guest', 'This is a guest, so there is no account behind it.');
  await q('insert into looks (owner_id, player_id, at) values ($1, $2, $3)', [owner, id, now()]);
  return { email: p.email, name: p.real_name };
}
