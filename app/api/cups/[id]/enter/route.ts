import { enter } from '@/server/cups.ts';
import { on } from '@/server/http.ts';

export const POST = on('player', ({ tx, at, me }) => tx(q => enter(q, at.id, me.id)));
