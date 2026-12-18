import { on } from '@/server/http.ts';
import { showLinks } from '@/server/players.ts';

// Say where else people can find you, or take it off again by sending it empty.
export const PUT = on('player', ({ tx, me, body }) => tx(async q => ({ links: await showLinks(q, me, body) })));
