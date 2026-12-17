import { on } from '@/server/http.ts';
import { unmask } from '@/server/views.ts';

// Who is behind one mask. Every time this is asked, it is written down.
export const POST = on('owner', ({ tx, at, me }) => tx(q => unmask(q, me.id, at.id)));
