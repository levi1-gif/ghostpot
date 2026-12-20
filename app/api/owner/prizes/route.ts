import { on } from '@/server/http.ts';
import { setPrizes } from '@/server/events.ts';

// { prize }: what an evening cup pays. { real }: may an event have a prize that is not coins.
export const PUT = on('owner', ({ tx, body }) => tx(q => setPrizes(q, body)));
