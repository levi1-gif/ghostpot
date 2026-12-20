import { on } from '@/server/http.ts';
import { ticketsOf } from '@/server/tickets.ts';

// Your own tickets, the newest first.
export const GET = on('player', ({ q, me }) => ticketsOf(q, me.id));
