import { on } from '@/server/http.ts';
import { googleOn } from '@/server/players.ts';
import type { Start } from '@/lib/views.ts';

// Who is signed in, and which ways in are open.
export const GET = on('anyone', async ({ who }): Promise<Start> => ({
  me: who && { id: who.id, name: who.name, look: who.look, kind: who.kind as 'guest' | 'google', owner: who.owner },
  google: googleOn(), home: process.env.NODE_ENV === 'development'
}));
