import { giftPlayer } from '@/server/gifts.ts';
import { on } from '@/server/http.ts';

// Send gift coins to a player from their page.
export const POST = on('player', ({ tx, me, body }) => tx(q => giftPlayer(q, body.to, me, body.coins)));
