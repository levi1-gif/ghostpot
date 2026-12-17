import { on } from '@/server/http.ts';
import { rule } from '@/server/matches.ts';

export const POST = on('owner', ({ tx, at, me, body }) => tx(q => rule(q, at.id, me.id, body.pick)));
