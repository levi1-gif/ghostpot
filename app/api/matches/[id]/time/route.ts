import { on } from '@/server/http.ts';
import { setTime } from '@/server/matches.ts';

// When to play. { at } asks for a time, { agree: true } takes the one the other player asked for, {} says no to it.
export const POST = on('player', ({ tx, at, me, body }) => tx(q => setTime(q, at.id, me.id, body)));
