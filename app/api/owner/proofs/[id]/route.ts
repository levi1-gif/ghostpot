import { on } from '@/server/http.ts';
import { Stop } from '@/server/stop.ts';

// One picture sent as proof. Served so that a browser can only ever treat it as a picture.
export const GET = on('owner', async ({ q, at }) => {
  const [p] = await q('select mime, body from proofs where id = $1 and body is not null', [at.id]);
  if (!p) throw new Stop(404, 'gone', 'There is nothing here.');
  return new Response(Buffer.from(p.body), { headers: { 'content-type': p.mime, 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox", 'cache-control': 'private, no-store' } });
});
