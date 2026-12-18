import { HOUR } from '@/server/clock.ts';
import { limit, on, origin, pass } from '@/server/http.ts';
import { guest, signIn } from '@/server/players.ts';

// Try it without an account. A whole campus can share one internet address, so there is room for a hall full of people.
export const POST = on('anyone', async ({ q, tx, req, body }) => {
  const from = origin(req); if (from) await limit(q, `new:${from}`, 150, HOUR);
  await pass.give(await tx(async t => signIn(t, await guest(t, body))));
});
