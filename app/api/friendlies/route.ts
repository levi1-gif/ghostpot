import { OTHER } from '@/lib/data.ts';
import { on, whole } from '@/server/http.ts';
import { challenge } from '@/server/matches.ts';

// A free match, now or at a time you pick. Gives back the invite to send to a friend.
export const POST = on('player', ({ tx, me, body }) => tx(q => challenge(q, me.id, whole(body.game, OTHER + 1), body.at, body.tag, body.title)));
