import { on } from '@/server/http.ts';
import { takeDown } from '@/server/matches.ts';

// Take a stream off the Watch page.
export const DELETE = on('owner', ({ q, at }) => takeDown(q, at.id));
