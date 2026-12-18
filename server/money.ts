import { randomUUID } from 'node:crypto';
import { ENTRY, START } from '../lib/data.ts';
import { now } from './clock.ts';
import type { Q } from './db.ts';
import { Stop } from './stop.ts';

// The record keeps whole units, a thousand to a coin, so nothing is ever rounded. (It started out in kobo: 5,000 naira then is 500 coins now.)
export const UNIT = 1000;
export const player = (id: string) => `player:${id}`, cup = (id: string) => `cup:${id}`;

// Moves coins once. The key names the reason ("entry for this seat", "prize for this cup"), so doing the same thing twice changes nothing.
export async function move(q: Q, key: string, what: string, cupId: string | null, lines: [account: string, coins: number][]) {
  if (lines.reduce((n, l) => n + l[1], 0) !== 0) throw new Error(`${key} does not balance`);
  const [t] = await q<{ id: string }>('insert into transfers (key, what, cup_id, at) values ($1, $2, $3, $4) on conflict (key) do nothing returning id', [key, what, cupId, now()]);
  if (!t) return false;
  await q(`insert into lines (transfer_id, account, amount) select $1::uuid, * from unnest($2::text[], $3::bigint[])`, [t.id, lines.map(l => l[0]), lines.map(l => l[1] * UNIT)]);
  return true;
}

export const balance = async (q: Q, account: string) => (await q<{ n: number }>('select coalesce(sum(amount), 0)::bigint as n from lines where account = $1', [account]))[0].n / UNIT;

export const history = (q: Q, account: string) => q<{ what: string; coins: number; game: number | null; at: Date }>(
  `select t.what, l.amount / ${UNIT} as coins, c.game, t.at from lines l join transfers t on t.id = l.transfer_id left join cups c on c.id = t.cup_id where l.account = $1 order by l.id desc limit 30`, [account]);

const own = (q: Q, me: string) => q('select id from players where id = $1 for no key update', [me]);

// Out of coins: a fresh start, for free.
export async function topUp(q: Q, me: string) {
  await own(q, me);
  if (await balance(q, player(me)) >= ENTRY) throw new Stop(409, 'enough', 'You still have enough to enter a cup.');
  await move(q, `topup:${randomUUID()}`, 'top up', null, [['mint', -START], [player(me), START]]);
}
