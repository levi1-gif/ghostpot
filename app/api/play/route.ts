import { on } from '@/server/http.ts';
import { playOf } from '@/server/views.ts';

// Where this player is right now: their cup, their match, and how the last one ended.
export const GET = on('player', ({ q, tx, close, me, query }) => playOf({ q, tx, close }, me, query.get('match')));
