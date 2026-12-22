import { OTHER, PROOF_FROM } from '../lib/data.ts';
import { HERE, keep, readLink } from '../lib/stream.ts';
import { DAY, MINUTE, now } from './clock.ts';
import { free, isOn, moveBy, newCode, note, refresh, refreshFriendly, type Match, type Said, type Side, type Table } from './cups.ts';
import type { Q } from './db.ts';
import { goodGame, tagFor, type Who } from './players.ts';
import { onShelf } from './shelf.ts';
import { Stop } from './stop.ts';

type Tx = <T>(w: (q: Q) => Promise<T>) => Promise<T>;
const gone = () => new Stop(404, 'gone', 'We cannot find that match.');
const sideOf = (m: Match, me: string): Side => { if (m.a === me) return 'a'; if (m.b === me) return 'b'; throw gone(); };

// Locks the match's cup (or the match, when it is a free one), brings it up to date, then does the work on it.
async function on(q: Q, id: string, work: (m: Match, t: Table) => void | Promise<void>) {
  const [m] = await q<{ cup_id: string | null }>('select cup_id from matches where id = $1', [id]);
  if (!m) throw gone();
  if (!m.cup_id) return void await refreshFriendly(q, id, t => work(t.all[0], t));
  // once to move on whatever was due, so nobody answers a match that has already run out of time
  const c = await refresh(q, m.cup_id);
  if (c?.status !== 'playing') throw new Stop(409, 'closed', 'This cup is over.');
  await refresh(q, m.cup_id, t => work(t.all.find(x => x.id === id)!, t));
}

export const claim = (q: Q, id: string, me: string, said: unknown, practice?: unknown) => on(q, id, async (m, t) => {
  const side = sideOf(m, me), bot = t.practice(m[side === 'a' ? 'b' : 'a']);
  if (!['won', 'lost', 'draw'].includes(said as string)) throw new Stop(400, 'said', 'Say how the match ended.');
  if (m.status !== 'ready') throw new Stop(409, 'closed', 'This match is not waiting for an answer.');
  if (m[`said_${side}`]) throw new Stop(409, 'said', 'You have already answered.');
  if (t.cup && m.round >= PROOF_FROM && !(await q("select 1 from proofs where match_id = $1 and player_id = $2 and kind = 'score' and again = $3", [id, me, m.again])).length) throw new Stop(400, 'score', 'Add the final score screen first.');
  m[`said_${side}`] = said as Said; m[`said_${side}_at`] = t.t;
  if (bot) m.practice_says = practice === 'disagree' ? 'disagree' : 'agree';
  t.touched.add(m); t.log.push(['answered', m, side]);
});

const BIGGEST = 900 * 1024;
// looks inside the file, because its name and type can say anything
const starts = (b: Buffer, ...bytes: number[]) => b.subarray(0, bytes.length).equals(Buffer.from(bytes));
const pictureType = (b: Buffer) => starts(b, 0xff, 0xd8, 0xff) ? 'image/jpeg' : starts(b, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a) ? 'image/png' : b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' ? 'image/webp' : null;

export type Proof = { picture?: Buffer; link?: unknown; sample?: unknown };
export const prove = (q: Q, id: string, me: string, kind: unknown, p: Proof) => on(q, id, async (m, t) => {
  const side = sideOf(m, me), bot = t.practice(m[side === 'a' ? 'b' : 'a']);
  if (kind !== 'score' && kind !== 'recording') throw new Stop(400, 'kind', 'We only take score screens and recordings.');
  if (m.status !== (kind === 'score' ? 'ready' : 'disputed')) throw new Stop(409, 'closed', 'This match does not need that now.');
  let mime: string | null = null, link: string | null = null;
  if (p.picture) {
    if (p.picture.length > BIGGEST) throw new Stop(413, 'big', 'That picture is too big.');
    if (!(mime = pictureType(p.picture))) throw new Stop(400, 'picture', 'That file is not a picture.');
  } else if (p.sample === true) {
    if (!bot) throw new Stop(400, 'sample', 'A sample only works against a practice ghost.');
    link = 'sample';
  } else {
    let u: URL | null = null; try { u = new URL(String(p.link)); } catch { /* not a link at all */ }
    if (kind === 'score' || u?.protocol !== 'https:' || u.href.length > 500) throw new Stop(400, 'link', 'Paste the full link to your recording, starting with https.');
    link = u.href;
  }
  await q(`insert into proofs (match_id, player_id, kind, again, mime, body, link, at) values ($1, $2, $3, $4, $5, $6, $7, $8)
    on conflict (match_id, player_id, kind, again) do update set mime = excluded.mime, body = excluded.body, link = excluded.link, at = excluded.at`, [id, me, kind, m.again, mime, bot ? null : p.picture ?? null, link, now()]);   // nobody will ever look at a picture sent to a practice ghost, so it is not kept
  t.log.push(['proof', m, `${kind} ${side}`]);
});

// The referee is the owner for now. They never judge a cup they are playing in.
export const rule = (q: Q, id: string, by: string, pick: unknown) => on(q, id, async (m, t) => {
  if (pick !== 'a' && pick !== 'b' && pick !== 'again') throw new Stop(400, 'pick', 'Pick player 1, player 2 or a replay.');
  if (t.seats.has(by) || (await q('select 1 from squads where cup_id = $1 and player_id = $2', [m.cup_id, by])).length) throw new Stop(403, 'playing', 'You are in this cup, so somebody else has to decide.');
  if (m.status !== 'disputed') throw new Stop(409, 'closed', 'This match is already settled.');
  if (pick === 'again') t.replay(m, 'referee'); else t.decide(m, m[pick], 'referee');
});

// A link is checked with the site it points to, so a private or deleted video never reaches the Watch page. If that site cannot be reached, the link is taken as it is.
async function plays(link: string) {
  const s = readLink(link);
  if (!s) throw new Stop(400, 'link', 'Paste the link to your own live video on YouTube, or your Twitch channel.');
  if (s.site === 'youtube') {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${s.id}`)}`, { signal: AbortSignal.timeout(4000) }).catch(() => null);
    if (r && r.status >= 400 && r.status < 500) throw new Stop(400, 'link', 'YouTube will not let us show that video. Make sure it is not private.');
  }
  return keep(s);
}

const canShow = (me: Who) => { if (me.kind !== 'account') throw new Stop(403, 'guest', 'Make an account to go live. Guests can watch.'); };
export async function goLive(tx: Tx, id: string, me: Who, link: unknown) {
  if (link !== null) canShow(me);
  await show(tx, id, me, link === null ? null : await plays(String(link)));
}
// Puts one side of a match on the Watch page, or takes it off.
export async function show(tx: Tx, id: string, me: Who, to: string | null) {
  if (to) canShow(me);
  await tx(q => on(q, id, async (m, t) => {
    const side = sideOf(m, me.id);
    if (to && m.status !== 'ready') throw new Stop(409, 'closed', 'You can only go live while the match is on.');
    if (to && t.practice(m[side === 'a' ? 'b' : 'a'])) throw new Stop(400, 'practice', 'Only matches between two people go on the Watch page.');
    if (to === HERE) await q('insert into airs (match_id, side, since, at) values ($1, $2, $3, $3) on conflict (match_id, side) do update set since = excluded.since, at = excluded.at', [id, side, now()]);
    m[`stream_${side}`] = to; t.touched.add(m); t.log.push([to ? 'live' : 'off air', m, side]);
  }));
}
export const takeDown = async (q: Q, id: string) => { await q('update matches set stream_a = null, stream_b = null where id = $1', [id]); await note(q, 'stream removed', null, id); };

// ---- When to play ----
const AHEAD = 14 * DAY;
// A time somebody typed. until: the last moment for a cup match, however often the two of them move it.
function goodTime(raw: unknown, until: Date | null = null) {
  const t = new Date(String(raw)), left = t.getTime() - now().getTime();
  if (!(left > -MINUTE)) throw new Stop(400, 'time', 'Pick a time that is still to come.');
  if (until ? t > until : left > AHEAD) throw new Stop(400, 'time', until ? 'The rest of the cup is waiting, so pick a time within 24 hours of the draw.' : 'Pick a time in the next two weeks.');
  return t;
}
// Ask for a time, agree to the one the other player asked for, or (with neither) say no to it or take your own back.
export const setTime = (q: Q, id: string, me: string, w: { at?: unknown; agree?: unknown }) => on(q, id, (m, t) => {
  const side = sideOf(m, me), foe = m[side === 'a' ? 'b' : 'a'], set = (play: Date | null, asked: Date | null, by: string | null) => { Object.assign(m, { play_at: play, asked_at: asked, asked_by: by }); t.touched.add(m); };
  if ((m.status !== 'ready' && !(m.status === 'waiting' && !t.cup)) || m.said_a || m.said_b) throw new Stop(409, 'closed', 'This match cannot be moved any more.');
  if (t.practice(foe)) throw new Stop(400, 'practice', 'Practice ghosts are always ready, so play whenever you like.');
  if (w.agree === true) {
    if (!m.asked_at || m.asked_by === me) throw new Stop(409, 'nothing', 'There is no new time to agree to.');
    set(goodTime(m.asked_at, t.cup && moveBy(m)), null, null);
  } else if (w.at) {
    const at = goodTime(w.at, t.cup && moveBy(m));
    // nobody has taken the invite yet, so there is nobody to ask
    if (foe) set(m.play_at, at, me); else set(at, null, null);
  } else set(m.play_at, null, null);
  t.log.push(['time', m, `${side} ${w.agree === true ? 'agreed' : w.at ? new Date(String(w.at)).toISOString() : 'no'}`]);
});

// ---- Free matches between friends ----
export async function challenge(q: Q, me: string, game: number, at?: unknown, tag?: unknown, other?: unknown) {
  const title = goodGame(game, other), play = at ? goodTime(at) : null;
  await onShelf(q, game); await free(q, me, !!play); await tagFor(q, me, game, tag);
  const invite = newCode(8);
  await q("insert into matches (game, title, round, slot, a, code, invite, status, created_at, play_at) values ($1, $7, 0, 0, $2, $3, $4, 'waiting', $5, $6)", [game, me, newCode(), invite, now(), play, title]);
  return { invite };
}

export async function accept(q: Q, invite: string, me: string, practice: boolean, tag?: unknown) {
  const [m] = await q<Match>('select * from matches where invite = $1 for update', [invite]);
  if (!m || m.status === 'void') throw new Stop(404, 'gone', 'This invite has been cancelled.');
  if (m.status !== 'waiting') throw new Stop(409, 'taken', 'Somebody else has already taken this match.');
  let other = me;
  if (practice) {
    // nobody to play with: the one who made the invite can call in a practice ghost
    if (m.a !== me) throw gone();
    if (m.game === OTHER) throw new Stop(400, 'practice', 'Practice ghosts only know the games on our list.');
    other = (await q<{ id: string }>("select id from players where kind = 'practice' order by random() limit 1"))[0].id;
  } else {
    if (m.a === me) throw new Stop(400, 'self', 'This is your own invite. Send it to a friend.');
    await free(q, me, !isOn(m)); await tagFor(q, me, m.game, tag);
  }
  // a practice ghost is ready now, whatever time was planned for the friend
  await q("update matches set b = $2, status = 'ready', ready_at = $3, play_at = $4 where id = $1", [m.id, other, now(), practice ? null : m.play_at]);
  await note(q, 'accepted', null, m.id, other);
}

// Walk away from a free match, before or after the friend arrives. It counts for nothing.
export async function quit(q: Q, id: string, me: string) {
  if (!await refreshFriendly(q, id, t => {
    const m = t.all[0]; sideOf(m, me);
    if (m.status === 'waiting' || m.status === 'ready') t.decide(m, null, 'cancelled');
  })) throw gone();   // a cup match is not one of these: there, "I lost" is how you give up
}
