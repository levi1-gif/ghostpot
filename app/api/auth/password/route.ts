import { MINUTE } from '@/server/clock.ts';
import { limit, on, pass } from '@/server/http.ts';
import { newPassword } from '@/server/players.ts';

// Change your password while you are signed in. It signs you out everywhere else.
export const POST = on('player', async ({ q, tx, me, body }) => { await limit(q, `pass:${me.id}`, 10, 15 * MINUTE); await newPassword(tx, q, me, (await pass.read())!, body); });
