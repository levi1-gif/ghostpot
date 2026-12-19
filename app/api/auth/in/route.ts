import { limitGuesses, on, letIn } from '@/server/http.ts';
import { logIn } from '@/server/players.ts';

// Sign in with an email and a password.
export const POST = on('anyone', async ({ q, req, body }) => {
  await limitGuesses(q, req, 'in', body.email);
  await letIn(q, await logIn(q, body));
});
