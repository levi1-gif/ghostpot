import { on } from '@/server/http.ts';
import { cashOut } from '@/server/money.ts';

export const POST = on('player', async ({ tx, me }) => ({ naira: await tx(q => cashOut(q, me.id)) }));
