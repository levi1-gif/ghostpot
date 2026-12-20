import { on } from '@/server/http.ts';
import { addGame, hideGame } from '@/server/events.ts';

// Put a game of your own on the site, or change its rules.
export const POST = on('owner', ({ tx, body }) => tx(q => addGame(q, body)));
// { name, hidden }: take a game off the site, or put it back.
export const PUT = on('owner', ({ tx, body }) => tx(q => hideGame(q, body)));
