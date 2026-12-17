import { on } from '@/server/http.ts';
import { cupsNow } from '@/server/views.ts';

// Every cup taking entries, and who is waiting in them.
export const GET = on('anyone', ({ q, tx, close, who }) => cupsNow({ q, tx, close }, who));
