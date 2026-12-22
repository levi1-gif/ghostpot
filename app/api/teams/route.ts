import { OTHER } from '@/lib/data.ts';
import { HOUR } from '@/server/clock.ts';
import { limit, on, whole } from '@/server/http.ts';
import { leaveTeam, makeTeam, setAgainst, teamsNow } from '@/server/teams.ts';

// Your team, and the teams that are looking for a match.
export const GET = on('player', ({ q, me }) => teamsNow(q, me));
export const POST = on('player', async ({ q, tx, me, body }) => { await limit(q, `team:${me.id}`, 20, HOUR); await tx(t => makeTeam(t, me, { game: whole(body.game, OTHER + 1), title: body.title, name: body.name, tag: body.tag, device: body.device })); return teamsNow(q, me); });
// How many you want to face.
export const PUT = on('player', async ({ q, tx, me, body }) => { await tx(t => setAgainst(t, me.id, body.against)); return teamsNow(q, me); });
// Leave, or with { out: a ghost name } take somebody out.
export const DELETE = on('player', async ({ q, tx, me, body }) => { await tx(t => leaveTeam(t, me.id, body.out)); return teamsNow(q, me); });
