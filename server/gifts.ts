import { randomUUID } from 'node:crypto';
import { GIFTS } from '../lib/data.ts';
import { answeredAfter, shown } from './air.ts';
import { now } from './clock.ts';
import type { Q } from './db.ts';
import { balance, move } from './money.ts';
import type { Who } from './players.ts';
import { Stop } from './stop.ts';

// Gift coins are not cup coins. People will buy them, they can only be sent to a player, and the player will be able to turn them into money.
// So they live in accounts of their own: "gift:" is what somebody can still send, "earned:" is what a player was given. Nothing moves between those and the free coins that pay for cups, in either direction.
// Buying and taking out need a payment company. Until one is connected gifts are shut on the live site, and on your own computer they run on test coins.
export const giftsOpen = () => process.env.NODE_ENV !== 'production';
export const toSend = (id: string) => `gift:${id}`, earned = (id: string) => `earned:${id}`;
const shut = () => new Stop(409, 'off', 'Gifts are not open yet.');

export async function testCoins(q: Q, me: string) {
  if (!giftsOpen()) throw shut();
  await move(q, `giftcoins:${randomUUID()}`, 'test gift coins', null, [['mint', -1000], [toSend(me), 1000]]);
}

async function gift(q: Q, me: Who, to: { id: string; kind: string }, n: unknown, match: string | null) {
  if (!giftsOpen()) throw shut();
  if (me.kind !== 'account') throw new Stop(403, 'guest', 'Make an account to send gifts.');
  if (!GIFTS.some(g => g.coins === n)) throw new Stop(400, 'coins', 'Pick one of the gifts.');
  if (to.id === me.id) throw new Stop(400, 'self', 'You cannot send a gift to yourself.');
  // a guest ghost lives in one browser, so what it was given could be lost for good
  if (to.kind !== 'account') throw new Stop(409, 'theirs', 'This player has no account yet, so they cannot get gifts.');
  await q('select id from players where id = $1 for no key update', [me.id]);   // one thing at a time, even from two open tabs
  // nobody pays an opponent to lose
  if ((await q(`select 1 from (select cup_id, player_id from seats union select cup_id, player_id from squads) x join (select cup_id, player_id from seats union select cup_id, player_id from squads) y on y.cup_id = x.cup_id join cups c on c.id = x.cup_id where x.player_id = $1 and y.player_id = $2 and c.status in ('open', 'playing')
    union all select 1 from matches m where m.status in ('ready', 'disputed') and (select count(distinct p) from (select m.a as p union all select m.b union all select player_id from lineups where match_id = m.id) s where p in ($1, $2)) = 2`, [me.id, to.id])).length) throw new Stop(403, 'playing', 'You are in the same cup or match as this player. You can send a gift when it is over.');
  if (await balance(q, toSend(me.id)) < (n as number)) throw new Stop(402, 'broke', 'You do not have enough gift coins.');
  const [g] = await q<{ id: string }>('insert into gifts (match_id, sender, receiver, coins, at) values ($1, $2, $3, $4, $5) returning id', [match, me.id, to.id, n, now()]);
  await move(q, `gift:${g.id}`, 'gift', null, [[toSend(me.id), -(n as number)], [earned(to.id), n as number]]);
}

// On the Watch page, to one side of a match that is live. For a team it goes to the captain.
export async function giftSide(q: Q, id: string, me: Who, side: unknown, n: unknown) {
  if (side !== 'a' && side !== 'b') throw new Stop(400, 'side', 'Pick one of the two players.');
  const [m] = await q<{ id: string; kind: string; on: boolean }>(`select p.id, p.kind, m.status = 'ready' and (${shown('a', 2)} is not null or ${shown('b', 2)} is not null) as on from matches m join players p on p.id = m.${side} where m.id = $1 and p.kind <> 'practice' and p.closed_at is null`, [id, answeredAfter()]);
  if (!m) throw new Stop(404, 'gone', 'We cannot find that match.');
  if (!m.on) throw new Stop(409, 'closed', 'This match is no longer live. You can still send a gift from their page.');
  await gift(q, me, m, n, id);
}
// From a player's own page, at any time.
export async function giftPlayer(q: Q, name: unknown, me: Who, n: unknown) {
  const [p] = await q<{ id: string; kind: string }>("select id, kind from players where lower(name) = lower($1) and kind <> 'practice' and closed_at is null", [String(name)]);
  if (!p) throw new Stop(404, 'gone', 'We cannot find that player.');
  await gift(q, me, p, n, null);
}
export const giftsIn = async (q: Q, match: string, who: string) => (await q<{ n: number }>('select coalesce(sum(coins), 0)::int as n from gifts where match_id = $1 and receiver = $2', [match, who]))[0].n;
// What somebody has of both, or null while gifts are shut.
export const giftPurse = async (q: Q, me: string) => (giftsOpen() ? { send: await balance(q, toSend(me)), earned: await balance(q, earned(me)), test: true } : null);
