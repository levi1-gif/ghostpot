import { linesOf, say, unsay } from '@/server/chat.ts';
import { MINUTE } from '@/server/clock.ts';
import { limit, on } from '@/server/http.ts';

// Talking next to a match that is being shown.
export const GET = on('anyone', ({ q, at, who }) => linesOf(q, at.id, who));
export const POST = on('player', async ({ q, at, me, body }) => { await limit(q, `say:${me.id}`, 15, MINUTE); await say(q, at.id, me, body.text); return linesOf(q, at.id, me); });
export const DELETE = on('player', async ({ q, at, me, body }) => { await unsay(q, at.id, me, body.line); return linesOf(q, at.id, me); });
