import { HOUR } from '@/server/clock.ts';
import { limit, on, origin } from '@/server/http.ts';
import { askHost } from '@/server/hosts.ts';

// A school, company or group asks GhostCup to run their cup. Anybody may ask, but only a few times an hour from one place.
export const POST = on('anyone', async ({ q, tx, req, body }) => {
  const from = origin(req); if (from) await limit(q, `host:${from}`, 5, HOUR);
  await limit(q, 'host:all', 60, HOUR);
  return tx(t => askHost(t, body));
});
