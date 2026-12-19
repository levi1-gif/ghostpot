import type { ChatLine, ChatView } from '../lib/views.ts';
import { answeredAfter, shown } from './air.ts';
import { now } from './clock.ts';
import type { Q } from './db.ts';
import type { Who } from './players.ts';
import { Stop } from './stop.ts';

// Talking next to a match on the Watch page. Everybody reads, accounts write, and it is only open while the match is being shown.
export const LONGEST_LINE = 200, SHOWS = 60;
const LINKS = /https?:|\bwww\.|\b(t|wa)\.me\b|[\w-]\.(com|net|org|ng|gg|ly|xyz|app|site|shop|link|info|online|top|live)\b/i;
// hidden letters that flip or break the line for everybody else are dropped, and so are towers of accents. Emoji stay whole
const clean = (v: unknown) => String(v ?? '').normalize('NFC').replace(/[\p{Cc}\u2028\u2029]+/gu, ' ').replace(/[\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim();

const theMatch = async (q: Q, id: string) => {
  const [m] = await q<{ a: string | null; b: string | null; on: boolean }>(`select m.a, m.b, m.status = 'ready' and (${shown('a', 2)} is not null or ${shown('b', 2)} is not null) as on from matches m where m.id = $1`, [id, answeredAfter()]);
  if (!m) throw new Stop(404, 'gone', 'We cannot find that match.');
  return m;
};
export async function linesOf(q: Q, id: string, who: Who | null): Promise<ChatView> {
  const m = await theMatch(q, id), keeps = !!who && (who.owner || who.id === m.a || who.id === m.b);
  const rows = await q<{ id: string; text: string; name: string; look: string; side: 'a' | 'b' | null; mine: boolean; at: Date }>(
    `select c.id, c.text, c.at, p.name, p.look, coalesce((select l.side from lineups l where l.match_id = c.match_id and l.player_id = c.player_id), case c.player_id when $2::uuid then 'a' when $3::uuid then 'b' end) as side, coalesce(c.player_id = $4::uuid, false) as mine
     from chat c join players p on p.id = c.player_id where c.match_id = $1 and p.closed_at is null order by c.id desc limit ${SHOWS}`, [id, m.a, m.b, who?.id ?? null]);
  const gifts = await q<{ id: string; coins: number; name: string; look: string; to: string; at: Date }>(
    `select g.id, g.coins, g.at, p.name, p.look, r.name as to from gifts g join players p on p.id = g.sender join players r on r.id = g.receiver where g.match_id = $1 and p.closed_at is null and r.closed_at is null order by g.id desc limit ${SHOWS}`, [id]);
  const all: (ChatLine & { at: Date })[] = [...rows.map(r => ({ id: Number(r.id), name: r.name, look: r.look, text: r.text, side: r.side, remove: keeps || r.mine, gift: null, at: r.at })),
    ...gifts.map(g => ({ id: Number(g.id), name: g.name, look: g.look, text: '', side: null, remove: false, gift: { coins: g.coins, to: g.to }, at: g.at }))];
  return { open: m.on, lines: all.sort((x, y) => x.at.getTime() - y.at.getTime()).slice(-SHOWS).map(({ at: _, ...l }) => l) };
}
export async function say(q: Q, id: string, me: Who, raw: unknown) {
  if (me.kind !== 'account') throw new Stop(403, 'guest', 'Make an account to talk. Guests can read along.');
  const text = clean(raw), m = await theMatch(q, id);
  if (!text) throw new Stop(400, 'empty', 'Write something first.');
  if ([...text].length > LONGEST_LINE) throw new Stop(400, 'long', `Keep it under ${LONGEST_LINE} letters.`);
  if (LINKS.test(text)) throw new Stop(400, 'link', 'Links are not allowed in here.');
  if (!m.on) throw new Stop(409, 'closed', 'This match is no longer live.');
  await q('insert into chat (match_id, player_id, text, at) values ($1, $2, $3, $4)', [id, me.id, text, now()]);
}
// Your own line, or any line when it is your match. The owner can remove every line.
export async function unsay(q: Q, id: string, me: Who, line: unknown) {
  if (!Number.isSafeInteger(line)) throw new Stop(400, 'line', 'We cannot find that line.');
  const [gone] = await q('delete from chat c using matches m where c.id = $1 and c.match_id = $2 and m.id = c.match_id and ($4 or c.player_id = $3 or m.a = $3 or m.b = $3) returning c.id', [line, id, me.id, me.owner]);
  if (!gone) throw new Stop(404, 'gone', 'We cannot find that line.');
}
