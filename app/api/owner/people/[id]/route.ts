import { tidyAir } from '@/server/air.ts';
import { dropFromCups } from '@/server/events.ts';
import { on, whole } from '@/server/http.ts';
import { closeAccount } from '@/server/players.ts';
import { removeFromTeam } from '@/server/teams.ts';
import { unmask } from '@/server/views.ts';

// The email behind one mask. Every time this is asked, it is written down.
export const POST = on('owner', ({ tx, at, me }) => tx(q => unmask(q, me.id, at.id)));
// Ban an account, suspend it with { days }, or open it again with { closed: false }.
export const PUT = on('owner', async ({ q, tx, at, me, body }) => { await tx(async t => { await closeAccount(t, me, at.id, body.closed !== false, body.days === undefined ? 0 : whole(body.days, 366, 1)); if (body.closed !== false) { await dropFromCups(t, at.id); await removeFromTeam(t, at.id); } }); await tidyAir(q); });
