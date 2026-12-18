import { on } from '@/server/http.ts';
import { dropLinks } from '@/server/players.ts';

// Take somebody's links off their player page.
export const DELETE = on('owner', ({ q, at }) => dropLinks(q, at.id));
