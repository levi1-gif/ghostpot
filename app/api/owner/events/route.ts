import { on } from '@/server/http.ts';
import { makeEvent } from '@/server/events.ts';

// A new event, with a name, a game, a time and a prize.
export const POST = on('owner', ({ tx, me, body }) => tx(q => makeEvent(q, me, body)));
