import { HOUR } from '@/server/clock.ts';
import { limit, on, pass, remember } from '@/server/http.ts';
import { keepGhost } from '@/server/players.ts';

// A guest adds an email and a password, and keeps the same ghost.
export const POST = on('player', async ({ q, tx, me, body }) => { await limit(q, `keep:${me.id}`, 20, HOUR); const out = await keepGhost(tx, me, body); await remember(q, (await pass.read())!); return out; });
