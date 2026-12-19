import { closeAir } from '@/server/air.ts';
import { on } from '@/server/http.ts';
import { takeDown } from '@/server/matches.ts';

// Take a stream off the Watch page.
export const DELETE = on('owner', async ({ q, at }) => { await takeDown(q, at.id); await closeAir(at.id); });
