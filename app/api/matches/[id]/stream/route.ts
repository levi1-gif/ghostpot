import { on } from '@/server/http.ts';
import { goLive } from '@/server/matches.ts';

// Show your stream on the Watch page, or take it down with link: null.
export const POST = on('player', ({ tx, at, me, body }) => goLive(tx, at.id, me, body.link ?? null));
