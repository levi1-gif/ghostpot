import { on } from '@/server/http.ts';
import { reshape } from '@/server/players.ts';

// Change how your ghost looks.
export const PUT = on('player', ({ q, me, body }) => reshape(q, me, body.look));
