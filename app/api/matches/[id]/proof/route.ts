import { MINUTE } from '@/server/clock.ts';
import { limit, on, sent } from '@/server/http.ts';
import { prove } from '@/server/matches.ts';

// A picture of the final score, or the recording. Pictures arrive as they are, links and samples as JSON.
// Each one can be close to a megabyte, so only a few in a while.
export const POST = on('player', async ({ q, tx, at, me, body, query, req }) => {
  await limit(q, `proof:${me.id}`, 12, 10 * MINUTE);
  let picture: Buffer | undefined;
  if (!req.headers.get('content-type')?.includes('application/json')) {
    picture = await sent(req, 1e6, 'That picture is too big.');
  }
  await tx(q => prove(q, at.id, me.id, query.get('kind'), { picture, link: body.link, sample: body.sample }));
});
