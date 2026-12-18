import { FIGHTERS, RANKS } from '../lib/data.ts';
import { BACKS, EYES, SKINS } from '../lib/look.ts';
import type { Db } from './db.ts';

// The ghosts the server plays itself, for practice cups and for the empty places in a real one. They are marked as practice everywhere and have no record.
// The first ten are the ones the design was made with. The rest only fill seats.
const MORE = ['Second Serve', 'Green Light', 'Loud Silence', 'Borrowed Time', 'Cold Zobo', 'Rain Check', 'Left Slipper', 'Plan B', 'Extra Time', 'Blue Generator', 'Slow Motion', 'Garden Egg', 'Old Nokia', 'Evening Star', 'Half Moon', 'Side Mirror', 'Free Kick', 'Sunday Rice', 'Dead Signal', 'Late Bus', 'Small Chops', 'Window Seat', 'Final Boss', 'Penny Wise', 'Open Roof', 'Dry Season'];
// spreads the looks out without any of them being random, so every copy of the site starts the same
const pick = (i: number, k: number, n: number) => (i * k + (i >> 2)) % n;

export const PRACTICE = [
  ...RANKS,
  ...MORE.map((name, i) => ({
    name,
    look: [pick(i, 3, FIGHTERS.length), pick(i, 2, SKINS.length), pick(i, 5, FIGHTERS.length), pick(i, 3, EYES.length), 0, pick(i, 4, BACKS.length)].join('-')
  }))
];

export async function seed({ q, tx }: Db) {
  const have = (await q<{ n: number }>(`select count(*)::int as n from players where kind = 'practice'`))[0].n;
  if (have >= PRACTICE.length) return;
  await tx(async t => {
    for (const p of PRACTICE) await t(`insert into players (kind, name, look) values ('practice', $1, $2) on conflict (lower(name)) do nothing`, [p.name, p.look]);
  });
}
