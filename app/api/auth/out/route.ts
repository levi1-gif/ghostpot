import { on, pass } from '@/server/http.ts';
import { signOut } from '@/server/players.ts';

export const POST = on('player', async ({ q }) => { await signOut(q, (await pass.read())!); await pass.take(); });
