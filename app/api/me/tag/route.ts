import { OTHER } from '@/lib/data.ts';
import { on, whole } from '@/server/http.ts';
import { retag } from '@/server/players.ts';

// Change how other players find you in one game.
export const PUT = on('player', ({ q, me, body }) => retag(q, me.id, whole(body.game, OTHER + 1), body.tag));
