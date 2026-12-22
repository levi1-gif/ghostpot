import { createHmac, randomBytes, randomInt } from 'node:crypto';
import { cookies } from 'next/headers';
import { DAY, HOUR, MINUTE, now } from './clock.ts';
import { db, type Db, type Q } from './db.ts';
import { STAYS, usedIn, whoIs, type Who } from './players.ts';
import { Stop } from './stop.ts';

const LIVE = process.env.NODE_ENV === 'production';
// the __Host- prefix makes the browser refuse the cookie on anything but this exact site over https
const PASS = LIVE ? '__Host-gp' : 'gp';
const how = (maxAge: number) => ({ httpOnly: true, secure: LIVE, sameSite: 'lax' as const, path: '/', maxAge });
export const pass = {
  read: async () => (await cookies()).get(PASS)?.value,
  give: async (token: string) => { (await cookies()).set(PASS, token, how(STAYS / 1000)); },
  take: async () => { (await cookies()).set(PASS, '', how(0)); }
};

// A random number that stays in the browser after signing out. When two accounts are used in one browser, the owner can see it
const MARK = LIVE ? '__Host-gp-mark' : 'gp-mark';
export async function remember(q: Q, token: string) {
  const jar = await cookies(), had = jar.get(MARK)?.value, mark = had && /^[\w-]{22}$/.test(had) ? had : randomBytes(16).toString('base64url');
  jar.set(MARK, mark, how((400 * DAY) / 1000)); await usedIn(q, mark, token);
}
export const letIn = async (q: Q, token: string) => { await pass.give(token); await remember(q, token); };

// Counts how often somebody does something, and says no when it is too much.
export async function limit(q: Q, key: string, most: number, ms: number) {
  const slot = Math.floor(now().getTime() / ms) * ms, [r] = await q<{ n: number }>('insert into tries (key, slot, n) values ($1, $2, 1) on conflict (key, slot) do update set n = tries.n + 1 returning n', [key, slot]);
  if (!randomInt(200)) await q('delete from tries where slot < $1', [now().getTime() - 2 * HOUR]);
  if (r.n > most) throw new Stop(429, 'slow', 'That is a lot at once. Wait a little and try again.');
}
// A fingerprint nobody can work backwards, not even with a copy of the database: the key to it is never stored there
const blur = (s: string) => createHmac('sha256', process.env.DATABASE_URL ?? 'at home').update(s).digest('base64url').slice(0, 22);
// where a request comes from, as a fingerprint that changes every day. Nobody's address is kept
export const origin = (req: Request) => {
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim();
  return !ip || ['::1', '127.0.0.1', '::ffff:127.0.0.1'].includes(ip) ? null : blur(ip + new Date().toDateString());
};
// Links and codes cannot be found by trying them all
export const limitCodes = async (q: Q, req: Request) => { const from = origin(req); if (from) await limit(q, `code:${from}`, 240, 10 * MINUTE); };
// Somebody trying one password after another gets slowed down: from one place, on one email, and on one email from everywhere
export async function limitGuesses(q: Q, req: Request, what: string, email: unknown) {
  const who = blur(String(email ?? '').trim().toLowerCase().slice(0, 254)), from = origin(req);
  if (from) { await limit(q, `${what}:${from}`, 200, HOUR); await limit(q, `${what}:${from}:${who}`, 10, 15 * MINUTE); }
  await limit(q, `${what}:${who}`, 40, 15 * MINUTE);
}

// Counted in the memory of this one copy of the server, before anything else happens, so it costs nothing: a script that asks hundreds of times a minute
// is turned away before it reaches the database, and cannot use up the free allowance of the site. Many people can share one address on a phone
// network, so that limit is high; one signed-in player is counted on their own. It starts again every minute.
const SEEN = new Map<string, number>(); let seenIn = 0;
function glance(req: Request, token: string | undefined) {
  const minute = Math.floor(Date.now() / MINUTE); if (minute !== seenIn || SEEN.size > 50000) { SEEN.clear(); seenIn = minute; }
  const count = (key: string, most: number) => { const n = (SEEN.get(key) ?? 0) + 1; SEEN.set(key, n); if (n > most) throw new Stop(429, 'slow', 'That is a lot at once. Wait a little and try again.'); };
  const from = origin(req); if (from) count(`from:${from}`, 3000);
  if (token) count(`one:${token.slice(-24)}`, 240);
}

export type Ask = Db & { req: Request; who: Who | null; me: Who; at: Record<string, string>; body: Record<string, unknown>; query: URLSearchParams };

// Wraps every endpoint: who is asking, are they allowed, what did they send, and one way to say no.
export function on(need: 'anyone' | 'player' | 'owner', work: (a: Ask) => Promise<unknown>) {
  return async (req: Request, ctx: { params: Promise<Record<string, string>> }) => {
    try {
      const token = await pass.read(); glance(req, token);
      const d = await db(), changes = req.method !== 'GET';
      if (changes) {
        // another website cannot press our buttons with a player's cookie
        const from = req.headers.get('origin'); let host = ''; try { host = from ? new URL(from).host : ''; } catch { /* not an address */ }
        if (!host || host !== (req.headers.get('x-forwarded-host') ?? req.headers.get('host'))) throw new Stop(403, 'origin', 'That did not come from GhostCup.');
      }
      const who = await whoIs(d.q, token);
      if (need !== 'anyone' && !who) throw new Stop(401, 'out', 'Put on a mask first.');
      if (need === 'owner' && !who!.owner) throw new Stop(404, 'gone', 'There is nothing here.');
      if (changes && who) await limit(d.q, `does:${who.id}`, 90, MINUTE);
      let body: Record<string, unknown> = {};
      if (changes && req.headers.get('content-type')?.includes('application/json')) {
        if (Number(req.headers.get('content-length')) > 40000) throw new Stop(413, 'big', 'That is too much to send.');
        const text = await req.text(); if (text.length > 10000) throw new Stop(413, 'big', 'That is too much to send.');
        try { const b = JSON.parse(text || '{}'); if (b && typeof b === 'object' && !Array.isArray(b)) body = b; } catch { throw new Stop(400, 'json', 'We could not read that.'); }
      }
      const at = (await ctx.params) ?? {};   // Next gives nothing at all when the address has no [part] in it
      if (at.id && !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(at.id)) throw new Stop(404, 'gone', 'There is nothing here.');
      if (at.invite && !/^[A-Z0-9]{4,16}$/.test(at.invite)) throw new Stop(404, 'gone', 'This invite has been cancelled.');
      const out = await work({ ...d, req, who, me: who!, at, body, query: new URL(req.url).searchParams });
      return out instanceof Response ? out : Response.json(out ?? { ok: true }, { headers: { 'cache-control': 'no-store' } });
    } catch (e) {
      if (e instanceof Stop) return Response.json({ error: e.message, code: e.code }, { status: e.status, headers: { 'cache-control': 'no-store' } });
      console.error(req.method, new URL(req.url).pathname, e);
      return Response.json({ error: 'Something broke on our side. Try again in a moment.', code: 'broke' }, { status: 500, headers: { 'cache-control': 'no-store' } });
    }
  };
}
export const whole = (v: unknown, below: number, from = 0) => { const n = Number(v); if (v === null || v === '' || !Number.isInteger(n) || n < from || n >= below) throw new Stop(400, 'number', 'We do not know that one.'); return n; };
