import { on } from '@/server/http.ts';
import { pickRival } from '@/server/teams.ts';

// Play this team, which is looking for a match.
export const POST = on('player', ({ tx, at, me }) => tx(q => pickRival(q, me.id, at.id)));
