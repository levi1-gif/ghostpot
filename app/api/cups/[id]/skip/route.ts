import { skip } from '@/server/cups.ts';
import { on } from '@/server/http.ts';

// Straight to the final of a practice cup.
export const POST = on('player', async ({ tx, at, me }) => { await tx(q => skip(q, at.id, me.id)); });
