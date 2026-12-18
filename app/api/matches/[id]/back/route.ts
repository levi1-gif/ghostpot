import { on } from '@/server/http.ts';
import { back } from '@/server/matches.ts';

// Put coins behind one side of a match, before it begins.
export const POST = on('player', ({ tx, at, me, body }) => tx(q => back(q, at.id, me, body.side, body.coins)));
