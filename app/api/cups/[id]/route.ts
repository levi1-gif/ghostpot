import { on } from '@/server/http.ts';
import { cupPage } from '@/server/views.ts';

// One cup: who is in it, and who plays who. Anybody can look.
export const GET = on('anyone', ({ q, tx, close, who, at }) => cupPage({ q, tx, close }, at.id, who));
