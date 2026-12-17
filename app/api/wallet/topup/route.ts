import { on } from '@/server/http.ts';
import { topUp } from '@/server/money.ts';

export const POST = on('player', ({ tx, me }) => tx(q => topUp(q, me.id)));
