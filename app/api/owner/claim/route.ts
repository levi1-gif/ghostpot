import { HOUR } from '@/server/clock.ts';
import { limit, on } from '@/server/http.ts';
import { claimOwner } from '@/server/players.ts';

// The owner's key, typed once by whoever runs GhostCup.
export const POST = on('player', async ({ q, tx, me, body }) => { await limit(q, `key:${me.id}`, 10, HOUR); await tx(t => claimOwner(t, me, body.key)); });
