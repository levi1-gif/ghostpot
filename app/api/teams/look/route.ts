import { on } from '@/server/http.ts';
import { look, teamsNow } from '@/server/teams.ts';

// Start looking for a team to play, keep looking, or stop with { on: false }.
export const POST = on('player', async ({ q, tx, me, body }) => { await tx(t => look(t, me.id, body.on !== false)); return teamsNow(q, me); });
