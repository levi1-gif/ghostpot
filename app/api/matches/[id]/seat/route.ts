import { seatAt } from '@/server/air.ts';
import { MINUTE } from '@/server/clock.ts';
import { limit, on, origin } from '@/server/http.ts';

// A pass to watch a match that is live here. A whole campus can share one address, so that limit is wide.
export const POST = on('anyone', async ({ q, req, who, at }) => {
  const from = origin(req); if (from) await limit(q, `seat:${from}`, 240, 10 * MINUTE);
  if (who) await limit(q, `seat:${who.id}`, 30, 10 * MINUTE);
  return seatAt(q, at.id, who);
});
