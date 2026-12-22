import { sayHere } from '@/server/cups.ts';
import { on } from '@/server/http.ts';

// "I'm here", in the last minutes before a cup starts. Whoever never says it is left out of the draw.
export const POST = on('player', ({ tx, at, me }) => tx(q => sayHere(q, at.id, me.id)));
