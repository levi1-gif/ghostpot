import type { TicketView } from '../lib/views.ts';
import type { Cup } from './cups.ts';
import type { Q } from './db.ts';
import { Stop } from './stop.ts';
import { cupView } from './views.ts';

// Tickets. Everybody who gets a place in a cup gets one, and everybody in a team gets their own. The code on it is only ever shown to the ghost it belongs to and to the owner.
type Row = Cup & { code: string; since: Date; name: string; look: string; team: string | null; lost_in: number | null; seat: string | null; taken: number };
const FIND = `select c.*, t.code, t.at as since, p.name, p.look, m.name as team, s.lost_in, s.player_id as seat, (select count(*)::int from seats n join players x on x.id = n.player_id where n.cup_id = c.id and x.kind <> 'practice') as taken
  from tickets t join cups c on c.id = t.cup_id join players p on p.id = t.player_id left join squads k on k.cup_id = t.cup_id and k.player_id = t.player_id
  left join seats s on s.cup_id = t.cup_id and s.player_id = coalesce(k.captain, t.player_id) left join teams m on m.id = s.team_id`;
const seen = (r: Row): TicketView => ({
  cup: { ...cupView(r), taken: r.taken }, code: r.code, at: r.since.toISOString(), name: r.name, look: r.look, team: r.team,
  state: r.status === 'off' && r.lost_in === null ? 'off' : r.status === 'off' ? 'out' : r.status === 'won' ? (r.winner && r.winner === r.seat ? 'won' : 'out') : r.lost_in === null ? 'in' : 'out'
});

// The newest first. cup: only the one for this cup
export const ticketsOf = async (q: Q, me: string, cup: string | null = null) => (await q<Row>(`${FIND} where t.player_id = $1 and ($2::uuid is null or c.id = $2::uuid) order by c.status in ('open', 'playing') desc, t.at desc limit 13`, [me, cup])).map(seen);

// The owner types a code to see whose place it is. Spaces and dashes do not matter
export async function checkTicket(q: Q, raw: unknown) {
  const code = String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, ''), [r] = code.length === 8 ? await q<Row>(`${FIND} where t.code = $1`, [code]) : [];
  if (!r) throw new Stop(404, 'gone', 'No ticket has that code.');
  return seen(r);
}
