import { limitCodes, on } from '@/server/http.ts';
import { doorOf, goIn } from '@/server/teams.ts';

// What is behind a team's link, for somebody who has not signed in yet too.
export const GET = on('anyone', async ({ q, req, at, who }) => { await limitCodes(q, req); return doorOf(q, at.invite, who); });
// Go through it: into the team, or into a match against it.
export const POST = on('player', ({ tx, at, me, body }) => tx(q => goIn(q, at.invite, me, body.tag)));
