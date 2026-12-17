import { skip } from '@/server/cups.ts';
import { on } from '@/server/http.ts';

// Straight to the final, when only practice ghosts are left to play.
export const POST = on('player', async ({ tx, at, me }) => { await tx(q => skip(q, at.id, me.id)); });
