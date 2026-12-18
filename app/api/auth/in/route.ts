import { limitGuesses, on, pass } from '@/server/http.ts';
import { logIn } from '@/server/players.ts';

// Sign in with an email and a password.
export const POST = on('anyone', async ({ q, req, body }) => {
  await limitGuesses(q, req, 'in', body.email);
  await pass.give(await logIn(q, body));
});
