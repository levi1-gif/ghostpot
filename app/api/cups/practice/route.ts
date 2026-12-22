import { GAMES } from '@/lib/data.ts';
import { HOUR } from '@/server/clock.ts';
import { practise } from '@/server/cups.ts';
import { limit, on, whole } from '@/server/http.ts';

// A practice cup: you and 19 practice ghosts, with no coins in it.
export const POST = on('player', async ({ q, tx, me, body }) => { await limit(q, `practice:${me.id}`, 12, HOUR); await tx(t => practise(t, whole(body.game, GAMES.length), me.id)); });
