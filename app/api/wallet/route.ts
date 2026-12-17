import { on } from '@/server/http.ts';
import { wallet } from '@/server/views.ts';

export const GET = on('player', ({ q, me }) => wallet(q, me));
