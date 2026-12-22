import { MINUTE } from '@/server/clock.ts';
import { limit, on, pass } from '@/server/http.ts';
import { twoOff, twoOn, twoStart } from '@/server/two.ts';

// 2-step sign-in for the owner's account. Without a code: start, and get the picture to scan. With one: turn it on.
export const POST = on('owner', async ({ q, me, body }) => {
  if (body.otp === undefined) return twoStart(q, me);
  await limit(q, `two:${me.id}`, 10, 15 * MINUTE); await twoOn(q, me, (await pass.read())!, body.otp);
});
// Turning it off needs a code from the phone as well
export const DELETE = on('owner', async ({ q, me, body }) => { await limit(q, `two:${me.id}`, 10, 15 * MINUTE); await twoOff(q, me, body.otp); });
