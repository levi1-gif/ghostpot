import { on, pass, siteOf } from '@/server/http.ts';
import { fromGoogle, signIn } from '@/server/players.ts';
import { Stop } from '@/server/stop.ts';

// The second half: Google sends the player back here.
export const GET = on('anyone', async ({ q, tx, req, who, query }) => {
  const site = siteOf(req), go = (to: string) => new Response(null, { status: 303, headers: { location: site + to, 'cache-control': 'no-store' } }), cookie = await pass.state();
  await pass.takeState();
  try {
    if (query.get('error')) throw new Stop(400, 'google', 'You did not finish signing in.');
    const { id, next } = await fromGoogle(tx, q, { code: query.get('code') ?? '', state: query.get('state') ?? '', cookie, back: `${site}/api/auth/google/callback`, me: who });
    await pass.give(await signIn(q, id)); return go(next);
  } catch (e) {
    if (!(e instanceof Stop)) console.error('google sign in', e);
    return go(`/enter?oops=${e instanceof Stop ? e.code : 'google'}`);
  }
});
