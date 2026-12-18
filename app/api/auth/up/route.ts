import { HOUR } from '@/server/clock.ts';
import { limit, on, origin, pass } from '@/server/http.ts';
import { signUp } from '@/server/players.ts';

// Create an account. Gives back the recovery code, this one time only.
export const POST = on('anyone', async ({ q, tx, req, body }) => {
  const from = origin(req); if (from) await limit(q, `new:${from}`, 150, HOUR);
  const { recovery, token } = await signUp(tx, body);
  await pass.give(token); return { recovery };
});
