import { on } from '@/server/http.ts';
import { checkTicket } from '@/server/tickets.ts';

// Whose ticket is this? The code travels in the body, so it never ends up in a log of addresses.
export const POST = on('owner', ({ q, body }) => checkTicket(q, body.code));
