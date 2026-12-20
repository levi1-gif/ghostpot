import { on } from '@/server/http.ts';
import { tagsOf } from '@/server/players.ts';
import { shelf } from '@/server/shelf.ts';
import type { Start } from '@/lib/views.ts';

// Who is signed in, and what the owner has set for the whole site.
export const GET = on('anyone', async ({ q, who }): Promise<Start> => ({
  me: who && { id: who.id, name: who.name, look: who.look, kind: who.kind as 'guest' | 'account', owner: who.owner, tags: await tagsOf(q, who.id) },
  home: process.env.NODE_ENV === 'development', shelf: await shelf(q)
}));
