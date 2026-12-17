import { HOUR } from '@/server/clock.ts';
import { limit, on, origin, pass, siteOf } from '@/server/http.ts';
import { toGoogle } from '@/server/players.ts';

// The first half of signing in with Google: remembers the form and says where to go.
export const POST = on('anyone', async ({ q, req, body }) => {
  const from = origin(req); if (from) await limit(q, `google:${from}`, 30, HOUR);
  const { url, state } = await toGoogle(q, body, `${siteOf(req)}/api/auth/google/callback`);
  await pass.giveState(state); return { url };
});
