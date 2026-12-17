import { on } from '@/server/http.ts';
import { watch } from '@/server/views.ts';

// Matches being streamed, the ones to see again, and the last winners.
export const GET = on('anyone', ({ q, tx, close, who }) => watch({ q, tx, close }, who));
