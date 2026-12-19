import { testCoins } from '@/server/gifts.ts';
import { on } from '@/server/http.ts';

// Gift coins to try gifting with. Only while developing, and refused on the live site.
export const POST = on('player', ({ tx, me }) => tx(q => testCoins(q, me.id)));
