import { enterCup } from '@/server/events.ts';
import { on } from '@/server/http.ts';

export const POST = on('player', ({ tx, at, me, body }) => tx(q => enterCup(q, at.id, me, body.tag, body.fee)));
