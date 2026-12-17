import { fill } from '@/server/cups.ts';
import { on } from '@/server/http.ts';

// Practice ghosts take the empty places, and the cup starts.
export const POST = on('player', ({ tx, at, me }) => tx(q => fill(q, at.id, me.id)));
