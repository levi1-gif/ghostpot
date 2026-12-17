import { on } from '@/server/http.ts';
import { claim } from '@/server/matches.ts';

// "I won", "I lost" or "A draw". The other player never sees it before the match is settled.
export const POST = on('player', ({ tx, at, me, body }) => tx(q => claim(q, at.id, me.id, body.said, body.practice)));
