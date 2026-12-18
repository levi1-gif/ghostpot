import { on } from '@/server/http.ts';
import { ownerRoom } from '@/server/views.ts';

// Disputes, coins and people. To everybody but the owner this page does not exist.
export const GET = on('owner', ({ q }) => ownerRoom(q));
