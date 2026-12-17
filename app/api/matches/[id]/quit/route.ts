import { on } from '@/server/http.ts';
import { quit } from '@/server/matches.ts';

// Walk away from a free match.
export const POST = on('player', async ({ tx, at, me }) => { await tx(q => quit(q, at.id, me.id)); });
