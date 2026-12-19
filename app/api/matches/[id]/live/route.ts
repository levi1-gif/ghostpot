import { keepAir, startAir, stopAir } from '@/server/air.ts';
import { MINUTE } from '@/server/clock.ts';
import { limit, on } from '@/server/http.ts';

// Go live on GhostPot itself: start, "still here", and stop.
export const POST = on('player', async ({ q, tx, at, me, close }) => { await limit(q, `live:${me.id}`, 10, 10 * MINUTE); return startAir({ q, tx, close }, at.id, me); });
export const PUT = on('player', ({ q, tx, at, me, close }) => keepAir({ q, tx, close }, at.id, me));
export const DELETE = on('player', ({ q, tx, at, me, close }) => stopAir({ q, tx, close }, at.id, me));
