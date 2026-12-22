import { DEVICES, GAMES, TEAM, gameName, onWhat } from '../lib/data.ts';
import type { DoorView, TeamRow, TeamView, TeamsView } from '../lib/views.ts';
import { MINUTE, SECOND, now } from './clock.ts';
import { canTake, newCode, note, placeOf, sit, ticketFor } from './cups.ts';
import type { Q } from './db.ts';
import { goodGame, goodName, tagFor, type Who } from './players.ts';
import { onShelf } from './shelf.ts';
import { Stop } from './stop.ts';

// Teams. A team is up to TEAM people with one captain, and it plays free matches against other teams of any size, like 2v2, 1v2 or 4v4.
// In a match each captain stands for their side, so everything a match already does (the answer, the time, going live) works the same. The people behind them are in "lineups".
type Team = { id: string; name: string; game: number; title: string | null; captain: string; against: number | null; join_code: string; dare_code: string; looking_at: Date | null; looking_since: Date | null; device: number; size: number };
const SIZE = '(select count(*)::int from members where team_id = t.id)', ROW = `t.id, t.name, t.game, t.title, t.captain, t.against, t.join_code, t.dare_code, t.looking_at, t.looking_since, t.device, ${SIZE} as size`;
const WON = "(select count(*)::int from matches m where m.status = 'decided' and m.how <> 'walkover' and ((m.team_a = t.id and m.winner = m.a) or (m.team_b = t.id and m.winner = m.b))) as won, (select count(*)::int from matches m where m.status = 'decided' and m.winner is not null and m.how <> 'walkover' and ((m.team_a = t.id and m.winner = m.b) or (m.team_b = t.id and m.winner = m.a))) as lost";
// a captain who closes the page stops looking by themself
export const LOOKS = 75 * SECOND;
const still = () => new Date(now().getTime() - LOOKS);

// how many they want to face. Until the captain says, it is as many as they are
const wants = (t: Team) => t.against ?? t.size;
const people = (n: number) => (n === 1 ? '1 player' : `a team of ${n}`);
const gone = () => new Stop(404, 'gone', 'We cannot find that team.');

// Hold a team still first, and only then read it. In one step the database would count its people as they were before it had to wait, and two people could take the same last place
const held = async (q: Q, where: string, args: unknown[]) => {
  const [h] = await q<{ id: string }>(`select t.id from teams t where ${where}`, args);
  return h ? (await q<Team>(`select ${ROW} from teams t where t.id = $1 and t.closed_at is null`, [h.id]))[0] ?? null : null;
};
// The player's own team
const mine = (q: Q, me: string) => held(q, 't.id = (select team_id from members where player_id = $1) for update of t', [me]);
async function captained(q: Q, me: string) {
  const t = await mine(q, me);
  if (!t) throw new Stop(409, 'alone', 'Make your team first.');
  if (t.captain !== me) throw new Stop(403, 'captain', 'Only your captain can do that.');
  return t;
}
const matchOn = async (q: Q, id: string) => (await q<{ id: string; play_at: Date | null }>("select id, play_at from matches where cup_id is null and status = 'ready' and (team_a = $1 or team_b = $1)", [id]))[0] ?? null;

// ---- Making one, and getting in ----
export async function makeTeam(q: Q, me: Who, w: { game: number; title?: unknown; name?: unknown; tag?: unknown; device?: unknown }) {
  if (await mine(q, me.id)) throw new Stop(409, 'team', 'You are already in a team. Leave it first.');
  await onShelf(q, w.game);
  const name = goodName(w.name, 'team'), title = goodGame(w.game, w.title), device = goodDevice(w.game, w.device); await tagFor(q, me.id, w.game, w.tag, device);
  const [t] = await q<{ id: string }>('insert into teams (name, game, captain, join_code, dare_code, created_at, title, device) values ($1, $2, $3, $4, $5, $6, $7, $8) on conflict (lower(name)) where closed_at is null do nothing returning id', [name, w.game, me.id, newCode(9), newCode(9), now(), title, device]);
  if (!t) throw new Stop(409, 'name', 'Another team has that name. Pick another one.');
  await seat(q, t.id, me.id);
}
// What a team plays on. Some games are only on phones, so nobody is asked
const goodDevice = (game: number, raw: unknown) => {
  if (GAMES[game]?.only) return GAMES[game].on;
  const n = raw === undefined ? 0 : Number(raw); if (!DEVICES[n]) throw new Stop(400, 'device', 'Say if you play on a phone, or on a console or PC.');
  return n;
};
async function seat(q: Q, team: string, who: string) {
  const [in_] = await q('insert into members (player_id, team_id, at) values ($1, $2, $3) on conflict (player_id) do nothing returning team_id', [who, team, now()]);
  if (!in_) throw new Stop(409, 'team', 'You are already in a team. Leave it first.');
}

// Both links lead here: the one that brings people into the team, and the one that calls another team out.
const behind = (q: Q, code: string, lock = '') => held(q, `(t.join_code = $1 or t.dare_code = $1) and t.closed_at is null ${lock}`, [code]);
export async function doorOf(q: Q, code: string, me: Who | null): Promise<DoorView> {
  const t = await behind(q, code); if (!t) throw gone();
  const [c] = await q<{ name: string; look: string }>('select name, look from players where id = $1', [t.captain]), [my] = me ? await q<Team>(`select ${ROW} from teams t where t.id = (select team_id from members where player_id = $1)`, [me.id]) : [], joins = t.join_code === code;
  return {
    kind: joins ? 'join' : 'dare', team: t.name, game: t.game, title: t.title, device: t.device, size: t.size, against: wants(t), captain: { name: c.name, look: c.look, practice: false }, mine: my?.id === t.id,
    open: joins ? t.size < TEAM : !(await matchOn(q, t.id)), yours: my ? { name: my.name, game: my.game, title: my.title, device: my.device, size: my.size, captain: my.captain === me!.id } : null
  };
}
export async function goIn(q: Q, code: string, me: Who, tag: unknown) {
  // your own team first, then theirs
  const own = await mine(q, me.id), t = await behind(q, code, 'for update of t'); if (!t) throw gone();
  if (t.join_code === code) {
    if (own?.id === t.id) return;
    if (own) throw new Stop(409, 'team', `You are already in ${own.name}. Leave that team first.`);
    if (t.size >= TEAM) throw new Stop(409, 'full', `${t.name} is full.`);
    await tagFor(q, me.id, t.game, tag, t.device); await seat(q, t.id, me.id);
  } else {
    if (own?.id === t.id) throw new Stop(400, 'self', 'That is your own link. Send it to another team.');
    await play(q, await captained(q, me.id), t);
  }
}

// ---- Who is in it ----
export async function setAgainst(q: Q, me: string, n: unknown) {
  const t = await captained(q, me), k = n === null ? null : Number(n);
  if (k !== null && (!Number.isInteger(k) || k < 1 || k > TEAM)) throw new Stop(400, 'size', `A team has 1 to ${TEAM} players.`);
  await q('update teams set against = $2 where id = $1', [t.id, k]);
}
// Leave, or (as the captain) take somebody out. When the captain leaves, whoever has been there longest takes over.
export async function leaveTeam(q: Q, me: string, out?: unknown) {
  const t = await mine(q, me); if (!t) return;
  let who = me;
  if (out !== undefined) {
    if (t.captain !== me) throw new Stop(403, 'captain', 'Only your captain can do that.');
    const [p] = await q<{ id: string }>('select p.id from members x join players p on p.id = x.player_id where x.team_id = $1 and lower(p.name) = lower($2)', [t.id, String(out)]);
    if (!p || p.id === me) throw new Stop(404, 'gone', 'They are not in your team.');
    who = p.id;
    await q('update teams set join_code = $2 where id = $1', [t.id, newCode(9)]);   // the old link dies with them, or they would walk straight back in
  }
  if ((await q(`select 1 ${placeOf('$1')} and c.size > 1`, [who])).length) throw new Stop(409, 'event', who === me ? 'Your team is in an event. Finish it first, or your captain takes the team out.' : 'They are in an event with your team. Finish it first, or take the team out.');
  const on = await matchOn(q, t.id);
  if (on && who === t.captain) throw new Stop(409, 'busy', 'Finish your match or cancel it first.');
  if (on) await q('delete from lineups where match_id = $1 and player_id = $2', [on.id, who]);
  await dropOut(q, t, who);
}
async function dropOut(q: Q, t: Team, who: string) {
  await q('delete from members where player_id = $1', [who]);
  const [next] = await q<{ player_id: string }>('select player_id from members where team_id = $1 order by at, player_id limit 1', [t.id]);
  if (!next) await q('update teams set closed_at = $2, looking_at = null, looking_since = null where id = $1', [t.id, now()]);
  else if (who === t.captain) await q('update teams set captain = $2, looking_at = null, looking_since = null where id = $1', [t.id, next.player_id]);
}
// The owner closed this account. A match its team had on stops counting
export async function removeFromTeam(q: Q, who: string) {
  const t = await mine(q, who); if (!t) return;
  const on = await matchOn(q, t.id);
  if (on && who === t.captain) await q("update matches set status = 'void', how = 'cancelled', decided_at = $2, stream_a = null, stream_b = null where id = $1", [on.id, now()]);
  await dropOut(q, t, who);
}

// ---- Finding somebody to play ----
// Pressed once to start, and then again and again by the captain's page while it stays open. Takes the team that has waited longest and fits: the same game, on the same kind of device, and the sizes both captains asked for.
export async function look(q: Q, me: string, on: boolean) {
  const t = await captained(q, me);
  if (!on) return void await q('update teams set looking_at = null, looking_since = null where id = $1', [t.id]);
  const on_ = await matchOn(q, t.id);
  if (on_?.play_at && on_.play_at.getTime() > now().getTime() + 10 * MINUTE) throw new Stop(409, 'busy', 'Your team already has a match planned. Play it or cancel it first.');
  if (on_) return;
  await ready(q, t);
  const fits = await q<{ id: string }>(`select t.id from teams t where t.closed_at is null and t.game = $1 and t.device = $7 and lower(coalesce(t.title, '')) = lower(coalesce($6, '')) and t.id <> $2 and t.looking_at > $3 and ${SIZE} = $4 and coalesce(t.against, ${SIZE}) = $5 order by t.looking_since for update of t skip locked`, [t.game, t.id, still(), wants(t), t.size, t.title, t.device]);
  for (const f of fits) { const foe = (await held(q, 't.id = $1', [f.id]))!; if (foe.size === wants(t) && wants(foe) === t.size && !(await busy(q, foe.id))) return void await begin(q, t, foe); }
  await q('update teams set looking_at = $2, looking_since = coalesce(looking_since, $2) where id = $1', [t.id, now()]);
}
// Picked from the list of teams that are looking.
export async function pickRival(q: Q, me: string, id: string) {
  const t = await captained(q, me), foe = await held(q, 't.id = $1 and t.closed_at is null and t.looking_at > $2 for update of t skip locked', [id, still()]);
  if (!foe || foe.id === t.id) throw new Stop(409, 'taken', 'That team has just found a match. Pick another one.');
  await play(q, t, foe);
}

// Somebody in this team who cannot play now, because they are in a cup or another match
async function busy(q: Q, team: string) {
  // one thing at a time for everybody in it, always in the same order
  const all = await q<{ id: string }>('select p.id from players p join members x on x.player_id = p.id where x.team_id = $1 order by p.id for no key update of p', [team]);
  const [p] = await q<{ id: string; name: string }>(`select p.id, p.name from players p where p.id = any($1::uuid[]) and (
    exists (select 1 ${placeOf('p.id')})
    or exists (select 1 from matches m where m.cup_id is null and m.status in ('waiting', 'ready') and (m.play_at is null or m.play_at <= $2) and (m.a = p.id or m.b = p.id or exists (select 1 from lineups l where l.match_id = m.id and l.player_id = p.id)))) order by p.id limit 1`, [all.map(x => x.id), new Date(now().getTime() + 10 * MINUTE)]);
  return p ?? null;
}
async function ready(q: Q, t: Team) {
  const p = await busy(q, t.id); if (p) throw new Stop(409, 'busy', p.id === t.captain ? 'You are in a cup or another match. Finish that one first.' : `${p.name} is in a cup or another match. They have to finish that one first.`);
}
// two teams that both said what they play on, and said something else, cannot meet inside the game
const apart = (a: number, b: number) => !!a && !!b && a !== b;
const sameGame = (a: Pick<Team, 'game' | 'title'>, b: Pick<Team, 'game' | 'title'>) => a.game === b.game && (a.title ?? '').toLowerCase() === (b.title ?? '').toLowerCase();
async function play(q: Q, t: Team, foe: Team) {
  if (!sameGame(t, foe)) throw new Stop(400, 'game', `${foe.name} plays ${gameName(foe.game, foe.title)}, and your team plays ${gameName(t.game, t.title)}.`);
  if (apart(t.device, foe.device)) throw new Stop(400, 'device', `${foe.name} plays${onWhat(foe.device)}, and your team plays${onWhat(t.device)}.`);
  if (wants(foe) !== t.size) throw new Stop(400, 'size', `${foe.name} wants to play ${people(wants(foe))}. You are ${t.size}.`);
  if (await matchOn(q, foe.id)) throw new Stop(409, 'taken', `${foe.name} is playing right now. Try again later.`);
  await ready(q, t);
  if (await busy(q, foe.id)) throw new Stop(409, 'taken', `Somebody in ${foe.name} is in another match. Try again later.`);
  await begin(q, t, foe);
}
async function begin(q: Q, a: Team, b: Team) {
  const [m] = await q<{ id: string }>("insert into matches (game, title, round, slot, a, b, team_a, team_b, code, status, created_at, ready_at) values ($1, $8, 0, 0, $2, $3, $4, $5, $6, 'ready', $7, $7) returning id", [a.game, a.captain, b.captain, a.id, b.id, newCode(), now(), b.title]);
  await q("insert into lineups (match_id, player_id, side) select $1, player_id, case when team_id = $2 then 'a' else 'b' end from members where team_id = any($3::uuid[])", [m.id, a.id, [a.id, b.id]]);
  await q('update teams set looking_at = null, looking_since = null where id = any($1::uuid[])', [[a.id, b.id]]);
  await note(q, 'teams', null, m.id, `${a.id} ${b.id}`);
}

// The whole team takes one place in an event. From then on it is these people, whoever joins or leaves the team later.
// If the place has a price, it is one price for the team and the captain pays it: nobody else's coins move because of what a captain presses
export async function enterTeam(q: Q, id: string, me: string, saw?: unknown) {
  const mates = (await q<{ player_id: string }>('select player_id from members where team_id = (select team_id from members where player_id = $1)', [me])).map(p => p.player_id), c = await canTake(q, id, [me, ...mates], saw), t = await captained(q, me);
  if (!sameGame(t, c)) throw new Stop(400, 'game', `This event is ${gameName(c.game, c.title)}, and your team plays ${gameName(t.game, t.title)}.`);
  if (apart(t.device, c.device)) throw new Stop(400, 'device', `This event is played${onWhat(c.device)}, and your team plays${onWhat(t.device)}.`);
  if (t.size !== c.size) throw new Stop(400, 'size', `This event is ${c.size}v${c.size}. Your team has ${t.size === 1 ? '1 player' : `${t.size} players`}.`);
  await ready(q, t); await sit(q, c, me, t.id);
  if (c.device && !t.device) await q('update teams set device = $2 where id = $1', [t.id, c.device]);   // a team from before we asked
  await q('insert into squads (cup_id, player_id, captain) select $1, player_id, $2 from members where team_id = $3', [c.id, me, t.id]); await ticketFor(q, c.id, mates);
  await q('update teams set looking_at = null, looking_since = null where id = $1', [t.id]);
}

// ---- What a player sees ----
export async function teamsNow(q: Q, me: Who): Promise<TeamsView> {
  const [t] = await q<Team & { won: number; lost: number }>(`select ${ROW}, ${WON} from teams t where t.id = (select team_id from members where player_id = $1)`, [me.id]);
  const mates = t ? await q<{ id: string; name: string; look: string; tag: string | null }>('select p.id, p.name, p.look, g.tag from members x join players p on p.id = x.player_id left join tags g on g.player_id = p.id and g.game = $2 where x.team_id = $1 order by p.id <> $3, x.at', [t.id, t.game, t.captain]) : [];
  const team: TeamView | null = t ? {
    name: t.name, game: t.game, title: t.title, device: t.device, size: t.size, against: wants(t), same: t.against === null, captain: t.captain === me.id, join: t.join_code, dare: t.captain === me.id ? t.dare_code : null, looking: !!t.looking_at && t.looking_at > still(), won: t.won, lost: t.lost,
    mates: mates.map(p => ({ name: p.name, look: p.look, practice: false, captain: p.id === t.captain, you: p.id === me.id, tag: p.tag }))
  } : null;
  const rows = await q<Team & { won: number; lost: number; looks: string[] }>(`select ${ROW}, ${WON}, (select array_agg(p.look order by p.id <> t.captain, x.at) from members x join players p on p.id = x.player_id where x.team_id = t.id) as looks
    from teams t where t.closed_at is null and t.looking_at > $1 and ($2::uuid is null or (t.id <> $2::uuid and t.game = $3::int and t.device = $5::int and lower(coalesce(t.title, '')) = lower(coalesce($4, '')))) order by t.looking_since limit 12`, [still(), t?.id ?? null, t?.game ?? null, t?.title ?? null, t?.device ?? null]);
  return { team, rivals: rows.map((r): TeamRow => ({ id: r.id, name: r.name, game: r.game, title: r.title, size: r.size, against: wants(r), looks: r.looks, won: r.won, lost: r.lost, fits: !!t && wants(r) === t.size })) };
}
