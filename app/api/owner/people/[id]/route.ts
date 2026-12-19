import { tidyAir } from '@/server/air.ts';
import { on } from '@/server/http.ts';
import { closeAccount } from '@/server/players.ts';
import { unmask } from '@/server/views.ts';

// The email behind one mask. Every time this is asked, it is written down.
export const POST = on('owner', ({ tx, at, me }) => tx(q => unmask(q, me.id, at.id)));
// Close an account, or open it again with { closed: false }.
export const PUT = on('owner', async ({ q, tx, at, me, body }) => { await tx(t => closeAccount(t, me, at.id, body.closed !== false)); await tidyAir(q); });
