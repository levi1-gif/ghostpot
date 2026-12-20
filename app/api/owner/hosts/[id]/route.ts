import { on } from '@/server/http.ts';
import { doneHost } from '@/server/hosts.ts';

// { done }: you answered this one, or not yet.
export const PUT = on('owner', ({ tx, at, body }) => tx(q => doneHost(q, at.id, body.done)));
