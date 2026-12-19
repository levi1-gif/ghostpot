import { limitCodes, on } from '@/server/http.ts';
import { accept } from '@/server/matches.ts';
import { inviteOf } from '@/server/views.ts';

export const GET = on('anyone', async ({ q, req, at, who }) => { await limitCodes(q, req); return inviteOf(q, at.invite, who); });
// Take the match. The one who made the invite can send practice: true to call in a practice ghost instead.
export const POST = on('player', ({ tx, at, me, body }) => tx(q => accept(q, at.invite, me.id, body.practice === true, body.tag)));
