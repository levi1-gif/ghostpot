import { limitGuesses, on, letIn } from '@/server/http.ts';
import { recover } from '@/server/players.ts';

// A new password, for somebody who still has their recovery code.
export const POST = on('anyone', async ({ q, tx, req, body }) => {
  await limitGuesses(q, req, 'forgot', body.email);
  const { recovery, token } = await recover(tx, q, body);
  await letIn(q, token); return { recovery };
});
