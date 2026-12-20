import { tidyAir } from '@/server/air.ts';
import { on } from '@/server/http.ts';
import { callOff, changeEvent, given } from '@/server/events.ts';

// Change an event that has not started.
export const PUT = on('owner', ({ tx, at, body }) => tx(q => changeEvent(q, at.id, body)));
// Call it off. Everybody in it is told on their Play screen.
export const DELETE = on('owner', async ({ q, tx, at }) => { await tx(t => callOff(t, at.id)); await tidyAir(q); });
// { given: true } once the winner has their real prize.
export const POST = on('owner', ({ tx, at, body }) => tx(q => given(q, at.id, body.given === true)));
