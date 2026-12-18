import { winBack } from '../lib/data.ts';
import type { Q } from './db.ts';
import { move, player as purse } from './money.ts';

// Fans who back a side. Their coins wait in the match's own account. When it is over, everybody on the winning side gets theirs back
// and shares what the other side put in, minus the fee.
export const held = (match: string) => `match:${match}`;
type Back = { id: string; match_id: string; player_id: string; side: 'a' | 'b'; coins: number };
export type Over = { id: string; a: string | null; winner: string | null; how: string | null };

// a match that was never really played, or that a coin decided, says nothing about who was right
const NOTHING = ['late', 'coin', 'walkover', 'cancelled'];
const sum = (l: { coins: number }[]) => l.reduce((n, b) => n + b.coins, 0);

// What each one gets when this side wins. Whole coins only: what is left over goes with the fee.
export function shares(backs: Pick<Back, 'side' | 'coins'>[], winner: 'a' | 'b' | null) {
  const right = sum(backs.filter(b => b.side === winner)), wrong = sum(backs) - right;
  // with nobody on one of the sides there is nothing to win, so everybody gets their coins back
  if (!winner || !right || !wrong) return { back: true, pays: backs.map(b => b.coins) };
  return { back: false, pays: backs.map(b => (b.side === winner ? winBack(b.coins, right, wrong) : 0)) };
}

export async function payBacks(q: Q, cup: string, over: Over[]) {
  if (!over.length) return;
  const all = await q<Back>('select id, match_id, player_id, side, coins from backs where match_id = any($1::uuid[]) and paid is null order by id for update', [over.map(m => m.id)]);
  for (const m of over) {
    const mine = all.filter(b => b.match_id === m.id); if (!mine.length) continue;
    const { back, pays } = shares(mine, !m.winner || NOTHING.includes(m.how ?? '') ? null : m.winner === m.a ? 'a' : 'b'), total = sum(mine), left = total - pays.reduce((n, x) => n + x, 0);
    await move(q, `backs:${m.id}`, back ? 'back refund' : 'back won', cup, [[held(m.id), -total], ...mine.map((b, i): [string, number] => [purse(b.player_id), pays[i]]).filter(l => l[1]), ...(left ? [['house', left] as [string, number]] : [])]);
    await q('update backs set paid = x.n from unnest($1::uuid[], $2::int[]) as x(i, n) where id = x.i', [mine.map(b => b.id), pays]);
  }
}
