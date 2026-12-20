import { GAMES, OTHER } from '../lib/data.ts';
import type { Shelf } from '../lib/views.ts';
import type { Q } from './db.ts';
import { Stop } from './stop.ts';

// What the owner decides for the whole site: which games are on it, what an evening cup pays, and whether events may have real prizes.
// Every page gets this with "who is here", so a change shows at the next visit.
export async function shelf(q: Q): Promise<Shelf> {
  const [s] = await q<{ prize: number; real_prizes: boolean }>('select prize, real_prizes from settings'), rows = await q<{ name: string; builtin: number | null; rule: string | null; team_rule: string | null; hidden: boolean }>('select name, builtin, rule, team_rule, hidden from shelf order by at, name');
  return {
    hidden: rows.filter(r => r.builtin !== null && r.hidden).map(r => r.builtin!), added: rows.filter(r => r.builtin === null && !r.hidden).map(r => ({ name: r.name, rule: r.rule ?? '', team: r.team_rule ?? '' })), prize: s.prize, real: s.real_prizes
  };
}
// Nobody starts anything new in a game that is off the site. What was already on goes on.
export async function onShelf(q: Q, game: number) {
  if (game !== OTHER && (await q('select 1 from shelf where builtin = $1 and hidden', [game])).length) throw new Stop(409, 'hidden', `${GAMES[game].name} is not on GhostCup right now. Pick another game.`);
}
