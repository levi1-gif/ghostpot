import { on } from '@/server/http.ts';
import { catchUp, ownerRoom } from '@/server/views.ts';
import { twoIsOn } from '@/server/two.ts';

// Disputes, coins and people. To everybody but the owner this page does not exist.
export const GET = on('owner', async ({ q, tx, close, me }) => { await catchUp({ q, tx, close }); return { ...(await ownerRoom(q)), two: await twoIsOn(q, me) }; });
