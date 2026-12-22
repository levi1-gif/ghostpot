import { randomInt } from 'node:crypto';
import { DAY, HOUR, now } from './clock.ts';
import type { Q } from './db.ts';
import { Stop } from './stop.ts';

// Counts how often somebody does something, and says no when it is too much.
export async function limit(q: Q, key: string, most: number, ms: number) {
  const slot = Math.floor(now().getTime() / ms) * ms, [r] = await q<{ n: number }>('insert into tries (key, slot, n) values ($1, $2, 1) on conflict (key, slot) do update set n = tries.n + 1 returning n', [key, slot]);
  // old counts are cleared now and then. The ones that count a whole day stay until that day is over
  if (!randomInt(200)) await q("delete from tries where slot < case when key like 'day:%' then $2::bigint else $1::bigint end", [now().getTime() - 2 * HOUR, now().getTime() - 2 * DAY]);
  if (r.n > most) throw new Stop(429, 'slow', 'That is a lot at once. Wait a little and try again.');
}
