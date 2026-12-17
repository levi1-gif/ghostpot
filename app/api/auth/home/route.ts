import { on, pass } from '@/server/http.ts';
import { homeOwner, signIn } from '@/server/players.ts';
import { Stop } from '@/server/stop.ts';

// A way into the owner's page while developing, before Google is set up. It does not exist on the real site.
export const POST = on('anyone', async ({ tx }) => {
  if (process.env.NODE_ENV !== 'development') throw new Stop(404, 'gone', 'There is nothing here.');
  await pass.give(await tx(async q => signIn(q, await homeOwner(q))));
});
