import { randomUUID } from 'node:crypto';
import { HERE } from '../lib/stream.ts';
import { HOUR, SECOND, now } from './clock.ts';
import type { Db, Q } from './db.ts';
import { show } from './matches.ts';
import type { Who } from './players.ts';
import { Stop } from './stop.ts';

// Going live on GhostPot itself. The picture and the sound travel through LiveKit, which passes them on and keeps nothing.
// We only say who may send, who may watch, and when it is over. Without the three keys none of this is offered.
const keys = () => ({ url: process.env.LIVEKIT_URL ?? '', key: process.env.LIVEKIT_API_KEY ?? '', secret: process.env.LIVEKIT_API_SECRET ?? '' });
export const canAir = () => { const k = keys(); return !!(k.url && k.key && k.secret); };
const kit = () => import('livekit-server-sdk');
const rooms = async () => { const k = keys(), { RoomServiceClient } = await kit(); return new RoomServiceClient(k.url.replace(/^ws/, 'http'), k.key, k.secret, { requestTimeout: 5 }); };

type Side = 'a' | 'b';
// The streamer's browser says "still here" every 20 seconds. After this long without it, the stream is off the Watch page.
export const QUIET = 75 * SECOND;
// one stream lasts this long at most, so a forgotten laptop cannot use up the month
export const LONGEST = 2 * HOUR;
const SEATS = 90, PASS = '5m';
// the site online and a copy on somebody's own computer can share one LiveKit project without closing each other's rooms
// One room for a match, with one or both players sending into it, so a fan who sees both screens only takes one seat.
const prefix = () => `${process.env.VERCEL_ENV ?? 'home'}-`, roomOf = (id: string) => prefix() + id;
const fresh = () => new Date(now().getTime() - QUIET);

async function pass(identity: string, room: string, sends: boolean) {
  const k = keys(), { AccessToken, TrackSource } = await kit(), t = new AccessToken(k.key, k.secret, { identity, ttl: PASS });
  t.addGrant(sends
    ? { roomJoin: true, room, canPublish: true, canPublishSources: [TrackSource.SCREEN_SHARE, TrackSource.SCREEN_SHARE_AUDIO, TrackSource.MICROPHONE], canPublishData: false, canSubscribe: false }
    : { roomJoin: true, room, canPublish: false, canPublishData: false, canSubscribe: true });
  return { url: k.url, token: await t.toJwt() };
}
// Ends the streams of a match for everybody watching. If LiveKit cannot be reached, the Watch page still lets go of it by itself.
export async function closeAir(id: string) { if (canAir()) await (await rooms()).deleteRoom(roomOf(id)).catch(() => {}); }
// One of the two stops. The room stays while the other one is still sending.
async function hangUp(q: Q, id: string, side: Side) {
  if (!canAir()) return;
  const [m] = await q<{ on: boolean }>(`select m.status = 'ready' and ${shown(side === 'a' ? 'b' : 'a', 2)} = '${HERE}' as on from matches m where m.id = $1`, [id, fresh()]);
  if (m?.on) await (await rooms()).removeParticipant(roomOf(id), `player-${side}`).catch(() => {}); else await closeAir(id);
}
// Closes rooms nobody should be in any more, for instance when a match is over but a browser was told nothing.
export async function tidyAir(q: Q) {
  if (!canAir()) return;
  const r = await rooms(), all = (await r.listRooms().catch(() => [])).filter(x => x.name.startsWith(prefix()));
  if (!all.length) return;
  const on = await q<{ id: string }>("select m.id from airs x join matches m on m.id = x.match_id where x.at > $1 and m.status = 'ready'", [fresh()]), keep = new Set(on.map(x => roomOf(x.id)));
  await Promise.all(all.filter(x => !keep.has(x.name)).map(x => r.deleteRoom(x.name).catch(() => {})));
}

const sideIn = async (q: Q, id: string, me: string): Promise<Side> => {
  const [m] = await q<{ a: string; b: string }>('select a, b from matches where id = $1 and (a = $2 or b = $2)', [id, me]);
  if (!m) throw new Stop(404, 'gone', 'We cannot find that match.');
  return m.a === me ? 'a' : 'b';
};
export async function startAir({ q, tx }: Db, id: string, me: Who) {
  if (!canAir()) throw new Stop(409, 'off', 'Going live here is not open yet. Paste a YouTube or Twitch link for now.');
  const side = await sideIn(q, id, me.id);
  await show(tx, id, me, HERE);
  try {
    await tidyAir(q);
    await (await rooms()).createRoom({ name: roomOf(id), emptyTimeout: 60, departureTimeout: 45, maxParticipants: SEATS });
    return await pass(`player-${side}`, roomOf(id), true);
  } catch (e) {
    console.error('air', e); await show(tx, id, me, null);
    throw new Stop(502, 'air', 'We could not start your stream. Try again in a moment.');
  }
}
// "Still here." The answer says whether the stream is still wanted.
export async function keepAir({ q, tx }: Db, id: string, me: Who) {
  const side = await sideIn(q, id, me.id);
  const [m] = await q<{ since: Date }>(`select x.since from matches m join airs x on x.match_id = m.id and x.side = $2 where m.id = $1 and m.status = 'ready' and m.stream_${side} = $3`, [id, side, HERE]);
  if (m && now().getTime() - m.since.getTime() < LONGEST) { await q('update airs set at = $3 where match_id = $1 and side = $2', [id, side, now()]); return { on: true }; }
  if (m) await show(tx, id, me, null);
  await hangUp(q, id, side);
  return { on: false };
}
export async function stopAir({ q, tx }: Db, id: string, me: Who) {
  const side = await sideIn(q, id, me.id);
  // a match that is already over has nothing to take down, only a room to close
  await show(tx, id, me, null).catch(e => { if (!(e instanceof Stop)) throw e; });
  await hangUp(q, id, side);
}
// One seat in front of a match. Anybody may have one, except the people who are playing it: they would see what they are up against.
export async function seatAt(q: Q, id: string, who: Who | null) {
  const [m] = canAir() ? await q<{ a: string; b: string }>(`select m.a, m.b from matches m where m.id = $1 and m.status = 'ready' and (${shown('a', 2)} = '${HERE}' or ${shown('b', 2)} = '${HERE}')`, [id, fresh()]) : [];
  if (!m) throw new Stop(404, 'over', 'This stream has ended.');
  if (who && (m.a === who.id || m.b === who.id || (await q('select 1 from lineups where match_id = $1 and player_id = $2', [id, who.id])).length)) throw new Stop(403, 'playing', 'You are playing this match, so you cannot watch it here.');
  return pass(`fan-${randomUUID()}`, roomOf(id), false);
}
// What a match really shows on one side: a stream on GhostPot only counts while its browser keeps answering. $n is the moment it must have answered after.
export const shown = (side: Side, n: number) => `case when m.stream_${side} = '${HERE}' and not exists (select 1 from airs x where x.match_id = m.id and x.side = '${side}' and x.at > $${n}) then null else m.stream_${side} end`;
export const answeredAfter = fresh;
