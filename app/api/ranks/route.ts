import { GAMES } from '@/lib/data.ts';
import { on, whole } from '@/server/http.ts';
import { ranks } from '@/server/views.ts';

// The leaderboard of one game, or of all of them without ?game=
export const GET = on('anyone', ({ q, who, query }) => ranks(q, query.has('game') ? whole(query.get('game'), GAMES.length, -1) : -1, who));
