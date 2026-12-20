import { HOST_BUDGETS, HOST_SIZES } from '../lib/data.ts';
import { DAY, now } from './clock.ts';
import type { Q } from './db.ts';
import { Stop } from './stop.ts';

// Schools, companies and game groups asking GhostCup to run a cup for them. What they send waits in the owner's room, and nobody else ever sees it.
const clean = (v: unknown, most: number) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, most + 1);
const text = (v: unknown, least: number, most: number, no: string) => { const s = clean(v, most); if (s.length < least || s.length > most) throw new Stop(400, 'host', no); return s; };
const pick = (v: unknown, of: readonly string[], no: string) => { const n = Number(v); if (v === '' || v === null || !Number.isInteger(n) || n < 0 || n >= of.length) throw new Stop(400, 'host', no); return n; };
const MAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i, PHONE = /^\+?[\d\s()-]{7,20}$/;
export const reachable = (s: string) => MAIL.test(s) || (PHONE.test(s) && s.replace(/\D/g, '').length >= 7);

export async function askHost(q: Q, b: Record<string, unknown>) {
  if (clean(b.site, 200)) return { ok: true };   // a box people never see: only a robot fills it in, and it is told all went well
  const who = text(b.who, 2, 80, 'Write the name of your school, company or group.');
  const game = text(b.game, 2, 40, 'Pick a game, or write its name.');
  const size = pick(b.size, HOST_SIZES, 'Pick how many players.');
  let day: string | null = null;
  if (b.day) {
    const s = String(b.day), t = Date.parse(`${s}T12:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(t) || t < now().getTime() - DAY || t > now().getTime() + 730 * DAY) throw new Stop(400, 'host', 'Pick a day from today on, or tap Not sure yet.');
    day = s;
  }
  const budget = pick(b.budget, HOST_BUDGETS, 'Pick your budget.');
  const name = text(b.name, 2, 60, 'Write your name.');
  const reach = text(b.reach, 5, 80, 'Write a phone number or an email we can reach you on.');
  if (!reachable(reach)) throw new Stop(400, 'host', 'Write a phone number or an email we can reach you on.');
  await q('insert into hosts (who, game, size, day, budget, name, reach, at) values ($1, $2, $3, $4, $5, $6, $7, $8)', [who, game, size, day, budget, name, reach, now()]);
  return { ok: true };
}

// The owner answered one, or wants it back on top
export async function doneHost(q: Q, id: string, done: unknown) {
  const r = await q('update hosts set done_at = $2 where id = $1 returning id', [id, done ? now() : null]);
  if (!r.length) throw new Stop(404, 'gone', 'There is nothing here.');
  return { ok: true };
}

// Newest first, answered ones at the bottom
export const hostsOf = async (q: Q) => (await q<{ id: string; who: string; game: string; size: number; day: string | null; budget: number; name: string; reach: string; at: Date; done_at: Date | null }>(
  "select id, who, game, size, to_char(day, 'YYYY-MM-DD') as day, budget, name, reach, at, done_at from hosts order by done_at is not null, at desc limit 60"
)).map(h => ({ id: h.id, who: h.who, game: h.game, size: h.size, day: h.day, budget: h.budget, name: h.name, reach: h.reach, at: new Date(h.at).toISOString(), done: !!h.done_at }));
