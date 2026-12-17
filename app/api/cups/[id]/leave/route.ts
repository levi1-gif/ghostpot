import { leave } from '@/server/cups.ts';
import { on } from '@/server/http.ts';

export const POST = on('player', ({ tx, at, me }) => tx(q => leave(q, at.id, me.id)));
