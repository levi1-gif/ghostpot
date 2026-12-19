import { linesOf } from '@/server/chat.ts';
import { giftSide } from '@/server/gifts.ts';
import { on } from '@/server/http.ts';

// Send gift coins to one of the players of a live match. Everybody reads about it next to the match.
export const POST = on('player', async ({ q, tx, at, me, body }) => { await tx(t => giftSide(t, at.id, me, body.side, body.coins)); return linesOf(q, at.id, me); });
