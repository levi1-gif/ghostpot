import { DEVICES, FIELDS, GAMES, OTHER, TEAM, gameName } from '../lib/data.ts';
import { tidy } from '../lib/names.ts';
import { DAY, MINUTE, now } from './clock.ts';
import { callOff as stop, enter, lock, placeOf, takeOut } from './cups.ts';
import type { Q } from './db.ts';
import { goodGame, type Who } from './players.ts';
import { onShelf, shelf } from './shelf.ts';
import { Stop } from './stop.ts';
import { enterTeam } from './teams.ts';

// What the owner does in their room: events, the games on the site and the prizes. Everything here is behind on('owner') in http.ts.
const SOON = 10 * MINUTE, FAR = 90 * DAY, MOST = 30;
const words = (raw: unknown, least: number, most: number, code: string, say: string) => {
  const s = typeof raw === 'string' ? tidy(raw) : '';
  if ((raw !== undefined && raw !== null && typeof raw !== 'string') || s.length < least || s.length > most || /[\p{C}<>]/u.test(s)) throw new Stop(400, code, say);
  return s;
};
const number = (raw: unknown, from: number, to: number, code: string, say: string) => { const n = Number(raw); if (raw === '' || raw === null || !Number.isInteger(n) || n < from || n > to) throw new Stop(400, code, say); return n; };

// Reads the form of an event. Every field is looked at again here, whatever the page already checked
async function read(q: Q, f: Record<string, unknown>) {
  const s = await shelf(q), name = words(f.name, 3, 40, 'name', 'Give the event a name of 3 to 40 letters.'), about = words(f.about, 0, 400, 'about', 'Keep the note under 400 letters.');
  let game = number(f.game, 0, OTHER, 'game', 'Pick a game.'), title = goodGame(game, f.title);
  // any other game can be typed. One we already have by that name is that one, however it was written
  if (title) { const same = (n: string) => n.toLowerCase() === title!.toLowerCase(), ours = GAMES.findIndex(g => same(g.name)); if (ours >= 0) { game = ours; title = null; } else title = s.added.find(a => same(a.name))?.name ?? title; }
  const size = number(f.size, 1, TEAM, 'size', `A team has 1 to ${TEAM} players.`), places = number(f.places, 2, 32, 'places', 'Pick how many can enter.');
  if (!FIELDS.includes(places)) throw new Stop(400, 'places', `An event has ${FIELDS.join(', ')} places.`);
  const least = number(f.least, 2, places, 'least', `At least 2 must come, and not more than the ${places} places.`), prize = number(f.prize, 0, 1000000, 'prize', 'The prize is a whole number of coins, up to 1,000,000.');
  // left out, the price stays what it was
  const fee = f.fee === undefined ? null : number(f.fee, 0, 10000000, 'fee', 'The price to enter is a whole number of coins, up to 10,000,000. 0 is free.');
  // what it is played on. Left out, it stays what it was
  const device = GAMES[game]?.only ? GAMES[game].on : f.device === undefined ? null : number(f.device, 0, DEVICES.length - 1, 'device', 'Say what they play on.');
  const at = new Date(String(f.at)); if (Number.isNaN(at.getTime())) throw new Stop(400, 'at', 'Pick a day and a time.');
  const kind = ['cash', 'merch', 'gadget'].includes(String(f.kind)) ? String(f.kind) : null, gift = kind ? words(f.gift, 2, 80, 'gift', 'Say what the winner gets, in 2 to 80 letters.') : null;
  if (!prize && !gift) throw new Stop(400, 'prize', 'An event needs a prize.');
  return { name, about: about || null, game, title, size, places, least, prize, fee, device, at, kind, gift, real: s.real };
}
const goodTime = (at: Date) => {
  const left = at.getTime() - now().getTime();
  if (left < SOON) throw new Stop(400, 'at', 'Pick a time at least ten minutes from now, so people can come.');
  if (left > FAR) throw new Stop(400, 'at', 'Pick a time in the next three months.');
};

export async function makeEvent(q: Q, me: Who, f: Record<string, unknown>) {
  const e = await read(q, f); goodTime(e.at); await onShelf(q, e.game);
  if (e.gift && !e.real) throw new Stop(409, 'real', 'Real prizes are switched off. Turn them on in your room first.');
  if ((await q<{ n: number }>("select count(*)::int as n from cups where event is not null and status in ('open', 'playing')"))[0].n >= MOST) throw new Stop(409, 'many', `You can have ${MOST} events at once.`);
  const [c] = await q<{ id: string }>(`insert into cups (game, title, day, starts_at, status, created_at, prize, event, places, size, least, about, gift_kind, gift, made_by, fee, device) values ($1, $2, 9, $3, 'open', $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) returning id`,
    [e.game, e.title, e.at, now(), e.prize, e.name, e.places, e.size, e.least, e.about, e.kind, e.gift, me.id, e.fee ?? 0, e.device ?? GAMES[e.game]?.on ?? 0]);
  return { id: c.id };
}

// Once somebody is in, what they came for stays: the game, what it is played on, the team size, the price to enter and a prize that can only go up.
export async function changeEvent(q: Q, id: string, f: Record<string, unknown>) {
  const c = await lock(q, id); if (!c?.event) throw gone();
  if (c.status !== 'open') throw new Stop(409, 'started', 'This event has started, so it cannot be changed.');
  const e = await read(q, f), fee = e.fee ?? c.fee, device = e.device ?? c.device, taken = (await q<{ n: number }>('select count(*)::int as n from seats where cup_id = $1', [id]))[0].n;
  if (e.at.getTime() !== c.starts_at.getTime()) goodTime(e.at);
  if (e.gift && !e.real && e.gift !== c.gift) throw new Stop(409, 'real', 'Real prizes are switched off. Turn them on in your room first.');
  if (taken) {
    if (e.game !== c.game || e.title !== c.title) throw new Stop(409, 'taken', 'Somebody has entered, so the game stays the same.');
    if (device !== c.device) throw new Stop(409, 'taken', 'Somebody has entered, so what it is played on stays the same.');
    if (e.size !== c.size) throw new Stop(409, 'taken', 'Somebody has entered, so the team size stays the same.');
    if (fee !== c.fee) throw new Stop(409, 'taken', 'Somebody has entered, so the price to enter stays the same.');
    if (e.prize < c.prize || (c.gift && e.gift !== c.gift)) throw new Stop(409, 'taken', 'Somebody has entered, so the prize can only go up.');
    if (e.gift && !c.gift) throw new Stop(409, 'taken', 'Somebody has entered already. Make a new event for a real prize.');
    if (e.places < taken) throw new Stop(409, 'taken', `${taken} have entered already.`);
  }
  await q('update cups set event = $2, about = $3, game = $4, title = $5, size = $6, places = $7, least = $8, prize = $9, starts_at = $10, gift_kind = $11, gift = $12, fee = $13, device = $14 where id = $1', [id, e.name, e.about, e.game, e.title, e.size, e.places, e.least, e.prize, e.at, e.kind, e.gift, fee, device]);
  // whoever said they are here said it for the old time
  if (e.at.getTime() !== c.starts_at.getTime()) await q('update seats set here_at = null where cup_id = $1', [id]);
}
const gone = () => new Stop(404, 'gone', 'We cannot find that event.');
export async function callOff(q: Q, id: string) {
  const c = await lock(q, id); if (!c?.event) throw gone();
  if (c.status !== 'open' && c.status !== 'playing') throw new Stop(409, 'over', 'This event is already over.');
  await stop(q, c, 'owner');
}
// The owner handed a real prize over, or pressed it by mistake
export async function given(q: Q, id: string, done: boolean) {
  const [c] = await q("update cups set given_at = $2 where id = $1 and gift is not null and status = 'won' returning id", [id, done ? now() : null]);
  if (!c) throw gone();
}

// One door into every cup. In a team event the captain brings the whole team. saw: the price they were shown
export async function enterCup(q: Q, id: string, me: Who, tag: unknown, saw?: unknown) {
  const [c] = await q<{ size: number }>('select size from cups where id = $1', [id]);
  if (c && c.size > 1) await enterTeam(q, id, me.id, saw); else await enter(q, id, me.id, tag, saw);
}
// A banned account gives up its place in anything that has not started. In a team event the team has to enter again without them
export async function dropFromCups(q: Q, who: string) {
  for (const p of await q<{ id: string; seat: string; status: string }>(`select c.id, s.player_id as seat, c.status ${placeOf('$1')}`, [who])) {
    const c = await lock(q, p.id);
    if (c.status === 'open') await takeOut(q, c.id, p.seat, 'left');
    else if (c.size > 1 && p.seat !== who) { await q('delete from squads where cup_id = $1 and player_id = $2', [c.id, who]); await q('delete from tickets where cup_id = $1 and player_id = $2', [c.id, who]); }
  }
}

// ---- The games on the site ----
export async function addGame(q: Q, f: Record<string, unknown>) {
  const name = goodGame(OTHER, f.name)!, rule = words(f.rule, 5, 80, 'rule', 'Say how a match is won, in 5 to 80 letters.'), team = words(f.team, 0, 80, 'rule', 'Keep the team rule under 80 letters.');
  if (GAMES.some(g => g.name.toLowerCase() === name.toLowerCase())) throw new Stop(409, 'have', `${name} is already on the list.`);
  await q('insert into shelf (name, rule, team_rule, at) values ($1, $2, $3, $4) on conflict (lower(name)) do update set rule = excluded.rule, team_rule = excluded.team_rule, hidden = false', [name, rule, team || null, now()]);
}
export async function hideGame(q: Q, f: Record<string, unknown>) {
  const name = String(f.name ?? ''), hidden = f.hidden === true, i = GAMES.findIndex(g => g.name === name);
  if (i >= 0) {
    await q('lock table shelf in share row exclusive mode');
    if (hidden && (await q<{ n: number }>('select count(*)::int as n from shelf where builtin is not null and hidden and builtin <> $1', [i]))[0].n >= GAMES.length - 1) throw new Stop(409, 'last', 'Keep at least one of these games on the site.');
    await q('insert into shelf (name, builtin, hidden, at) values ($1, $2, $3, $4) on conflict (name) do update set hidden = excluded.hidden', [gameName(i), i, hidden, now()]);
  } else if (!(await q('update shelf set hidden = $2 where name = $1 and builtin is null returning name', [name, hidden])).length) throw new Stop(404, 'gone', 'We cannot find that game.');
}

// ---- The prizes ----
// A new prize for the evening cups counts for every cup nobody is in yet. Whoever has entered one keeps the prize they saw.
export async function setPrizes(q: Q, f: Record<string, unknown>) {
  if (f.prize !== undefined) {
    const prize = number(f.prize, 1, 1000000, 'prize', 'The prize is a whole number of coins, from 1 to 1,000,000.');
    await q('update settings set prize = $1', [prize]);
    await q("update cups c set prize = $1 where status = 'open' and event is null and not practice and not exists (select 1 from seats where cup_id = c.id)", [prize]);
  }
  if (f.real !== undefined) await q('update settings set real_prizes = $1', [f.real === true]);
}
