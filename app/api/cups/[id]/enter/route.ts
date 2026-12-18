import { enter } from '@/server/cups.ts';
import { on } from '@/server/http.ts';

export const POST = on('player', ({ tx, at, me, body }) => tx(q => enter(q, at.id, me.id, body.tag)));
