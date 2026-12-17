import { on } from '@/server/http.ts';
import { prove } from '@/server/matches.ts';
import { Stop } from '@/server/stop.ts';

// A picture of the final score, or the recording. Pictures arrive as they are, links and samples as JSON.
export const POST = on('player', async ({ tx, at, me, body, query, req }) => {
  let picture: Buffer | undefined;
  if (!req.headers.get('content-type')?.includes('application/json')) {
    if (Number(req.headers.get('content-length')) > 2e6) throw new Stop(413, 'big', 'That picture is too big.');
    picture = Buffer.from(await req.arrayBuffer());
  }
  await tx(q => prove(q, at.id, me.id, query.get('kind'), { picture, link: body.link, sample: body.sample }));
});
