// on: what the evening cups of a game are played on, a place in DEVICES. only: the game is made for that and nothing else.
// level: a match can end level, so the players turn penalties on before a cup match
export const GAMES: { name: string; rule: string; team: string; on: number; only?: boolean; level?: boolean }[] = [
  { name: 'eFootball', rule: 'One match, with penalties if it ends level.', team: 'One co-op match, with penalties if it ends level.', on: 1, level: true },
  { name: 'EA FC', rule: 'One match, with penalties if it ends level.', team: 'One co-op match, with penalties if it ends level.', on: 2, level: true },
  { name: 'Mortal Kombat', rule: 'First to 2 rounds.', team: 'Take turns, one fight each. Most wins takes it.', on: 2 },
  { name: 'COD Mobile', rule: '1v1 duel. First to 3 rounds.', team: 'Private room, team against team. Best of 3 maps.', on: 1, only: true },
  { name: 'Free Fire', rule: '1v1 custom room. First to 4 rounds.', team: 'Custom room, team against team. First to 4 rounds.', on: 1, only: true }
];
// What a cup, a team or an in-game name is for. 0 is any device, or nobody has said. Phone players and console players are never drawn against each other
export const DEVICES = ['Any device', 'Phone', 'Console or PC'];
export const onWhat = (device: number) => ['', ' on phones', ' on console or PC'][device] ?? '';
// How many times a match that ends level, or that nobody can settle, is played again
export const REPLAYS = 2;
// Anything that is not on the list. Whoever starts the match types its name. Cups, practice ghosts and the leaderboard are only for the games above.
export const OTHER = GAMES.length;
export const gameName = (game: number, title?: string | null) => GAMES[game]?.name ?? title ?? 'Another game';
export const playsOn = (c: { game: number; title?: string | null; device: number }) => gameName(c.game, c.title) + onWhat(c.device);
// added: the games the owner put on the site, which come with a rule of their own
export const ruleOf = (game: number, team = false, title?: string | null, added: { name: string; rule: string; team: string }[] = []) => {
  if (game !== OTHER) return team ? GAMES[game].team : GAMES[game].rule;
  const own = added.find(a => a.name.toLowerCase() === (title ?? '').toLowerCase()); return (own && (team ? own.team || own.rule : own.rule)) || 'Agree how you win before you start.';
};
// the most people in one team. Any size can play any other size, like 2v2, 1v2 or 4v4
export const TEAM = 5;
// Where each game is played on the landing page, in the order of GAMES. Every game has its own painting, cut into layers.
// at is the point of the painting to keep in view, flip turns it round, ground is the plain colour behind it, who the fighter standing in it (a place in FIGHTERS).
export const ARENAS: { art: string; layers: string[]; at: string; flip?: boolean; ground: string; who: number }[] = [
  { art: 'pitch', layers: ['bg', 'fg'], at: '50%', ground: '#93d1a5', who: 6 },
  { art: 'tunnel', layers: ['bg', 'fg'], at: '42%', ground: '#a99bea', who: 5 },
  { art: 'temple', layers: ['bg', 'fg'], at: '50%', ground: '#ff8f78', who: 4 },
  { art: 'street', layers: ['bg', 'fg'], at: '50%', ground: '#e5bd68', who: 3 },
  { art: 'island', layers: ['bg', 'fg'], at: '38%', ground: '#7fced6', who: 2 }
];
// A cup: up to 20 players enter for free, they knock each other out in 1v1 matches, and the last one standing gets the prize.
// GhostCup puts the prize up itself. It is set before anybody enters and stays the same however many come, so nobody ever plays for what the others paid.
export const PLACES = 20;
// Everybody with a place says "I'm here" in these last minutes before the start. Whoever does not is left out of the draw
export const HERE_MINUTES = 15;
// How full a cup is, in words. Once somebody is in, it says how many places are left, so a cup that is filling up looks like it
export const fullness = (c: { places: number; taken: number }) => { const left = c.places - c.taken; return !c.taken ? `Up to ${c.places} players` : left <= 0 ? 'Full' : `${left} ${left === 1 ? 'place' : 'places'} left`; };
export const PRIZE = 10000;   // until the owner sets another one in their room
// An event is a cup the owner sets up: how many players or teams can enter, and how many on each side
export const FIELDS = [4, 8, 16, 32];
export const sides = (size: number) => `${size}v${size}`;
// What a viewer can send a player. Gift coins are their own thing and never go into a cup, see server/gifts.ts. mask: how it looks, when it is not just coins
export const GIFTS: { name: string; coins: number; mask?: Finish }[] = [{ name: 'A coin', coins: 10 }, { name: 'A handful', coins: 50 }, { name: 'Bone mask', coins: 100, mask: 'bone' }, { name: 'Gold mask', coins: 500, mask: 'king' }];
// Coins are what you win. Nobody can buy them, and nobody can withdraw them. Some events take them as the price to enter
export const amount = (n: number) => Math.round(n).toLocaleString('en-US');
export const coins = (n: number) => amount(n) + ' coins';
export const prizeOf = (e: { prize: number; gift: string | null }) => (e.gift ? (e.prize ? `${e.gift} and ${coins(e.prize)}` : e.gift) : coins(e.prize));
// One event as a few plain sentences: for search engines, AI tools, shared links and anybody whose browser runs no scripts.
// The server writes it and cannot know the reader's own clock, so the time is Lagos time and says so
export const inWords = (e: { game: number; title: string | null; device: number; size: number; places: number; startsAt: string; status: string; prize: number; gift: string | null; fee: number }) => {
  const at = new Date(e.startsAt), day = at.toLocaleDateString('en-GB', { timeZone: 'Africa/Lagos', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(',', '');
  const hour = at.toLocaleTimeString('en-US', { timeZone: 'Africa/Lagos', hour: 'numeric', minute: '2-digit' }).replace(':00', '').replace(/\s/g, ' ').toLowerCase();
  const what = `${playsOn(e)}, ${sides(e.size)}, up to ${e.places} players.`, prize = `${e.size > 1 ? 'Each winner' : 'The winner'} ${e.status === 'won' ? 'got' : 'gets'} ${prizeOf(e)}.`;
  if (e.status === 'off') return `${what} This event was called off.`;
  if (e.status === 'won') return `${what} Played on ${day}. ${prize}`;
  return `${what} ${e.status === 'playing' ? `On now, since ${day} at ${hour}` : `Starts ${day} at ${hour}`}, Lagos time. ${prize} ${e.fee ? `It costs ${coins(e.fee)} to enter.` : 'Free to enter.'}`;
};
export const entryOf = (fee: number) => (fee ? coins(fee) : 'Free');
// How many won coins stand for one naira of a registration fee: 100,000 for ₦1,000. Only the owner sees this, to pick a price. Players never swap one for the other
export const PER_NAIRA = 100;
export const DAYS = ['Tonight', 'Friday', 'Saturday'];
// the same words in the middle of a sentence
export const dayIn = (n: number) => (n ? DAYS[n] : 'tonight');
// 17 to 32 players begin in the first round, 9 to 16 in the last 16, and so on. Nobody ever gets more than one free pass
export const ROUNDS = ['First round', 'Last 16', 'Quarter-final', 'Semi-final', 'Final'];
// from this round on, both players must send the final score screen
export const PROOF_FROM = 2;

export type Finish = 'bone' | 'king' | 'brawler' | 'wanderer' | 'hacker' | 'striker' | 'boss';
// art is the picture in public/art, ground is that picture's own background colour
export const FIGHTERS: { name: string; line: string; ground: string; eye: string; mask: Finish; art: string }[] = [
  { name: 'The Duelist', line: 'Calm until the coin drops.', ground: '#876f7c', eye: '#ff3048', mask: 'bone', art: 'duelist' },
  { name: 'The King', line: 'Has never once rushed.', ground: '#bc6e59', eye: '#ffb02e', mask: 'king', art: 'king' },
  { name: 'The Brawler', line: 'Hits first, asks later.', ground: '#3f6c6f', eye: '#4de8f4', mask: 'brawler', art: 'brawler' },
  { name: 'The Wanderer', line: 'Finds all of this funny.', ground: '#c19b50', eye: '#7dff5a', mask: 'wanderer', art: 'wanderer' },
  { name: 'The Boss', line: 'Still not impressed.', ground: '#b68791', eye: '#ff5fa8', mask: 'boss', art: 'boss' },
  { name: 'The Hacker', line: 'Won this yesterday.', ground: '#7a8d79', eye: '#b45cff', mask: 'hacker', art: 'hacker' },
  { name: 'The Striker', line: 'Already celebrating.', ground: '#526472', eye: '#ff3a2e', mask: 'striker', art: 'striker' }
];

// The first ten practice ghosts, run by GhostCup and marked as practice everywhere. look is their ghost (see lib/look).
export const RANKS: { name: string; look: string }[] = [
  { name: 'Quiet Storm', look: '5-1-5-5-0-5' },
  { name: 'Nine Lives', look: '0-1-0-0-0-0' },
  { name: 'Low Battery', look: '2-1-2-2-0-2' },
  { name: 'Third Mainland', look: '3-1-3-3-0-3' },
  { name: 'No Signal', look: '1-1-1-1-0-1' },
  { name: 'Soft Life', look: '4-1-4-4-0-4' },
  { name: 'Harmattan', look: '1-0-3-6-1-8' },
  { name: 'Night Bus', look: '6-1-6-0-0-6' },
  { name: 'Paper Crown', look: '2-3-1-1-2-9' },
  { name: 'Last Danfo', look: '5-2-2-3-0-10' }
];
// The trailer. The home page has a section for it, and the Watch page shows it when nobody is live. Both stay hidden while this is empty. Put the film in public/video and write its address here, like '/video/trailer.mp4'
export const TRAILER = '/video/trailer.mp4';
// The same film made light, for the small silent one on the home page. Left empty, the full film plays there too.
export const TRAILER_LOOP = '/video/trailer-loop.mp4';
// Every page, with the words the menu and the footer use for them. The menu holds them all: the four people use every day are big, the rest stand small under them.
export const PAGES: { name: string; href: string }[] = [
  { name: 'Play', href: '/play' },
  { name: 'Events', href: '/events' },
  { name: 'Watch', href: '/watch' },
  { name: 'Profile', href: '/profile' }
];
// What a school, company or group picks when they ask GhostCup to run their cup. The place in the list is what is stored
export const HOST_SIZES = ['Up to 20', '21 to 50', '51 to 100', 'More than 100'] as const;
export const HOST_BUDGETS = ['₦100,000 to ₦250,000', '₦250,000 to ₦500,000', 'More than ₦500,000'] as const;
export const MORE: { name: string; href: string }[] = [
  { name: 'Home', href: '/' },
  { name: 'Ranks', href: '/leaderboard' },
  { name: 'Skins', href: '/characters' },
  { name: 'Players', href: '/join' },
  { name: 'Rules', href: '/rules' },
  { name: 'Terms', href: '/terms' },
  { name: 'Run a cup', href: '/host' }
];

// Which painted scene stands behind each page.
export const SCENE_OF: Record<string, { name: 'bowl' | 'arena' | 'city' | 'night'; fx: number; alt: string }> = {
  '/': { name: 'bowl', fx: 0.66, alt: '' },
  '/play': { name: 'arena', fx: 0.5, alt: 'Two fighters facing each other in a stone arena chained between cliffs' },
  '/join': { name: 'night', fx: 0.56, alt: 'A city on the water at night, with a giant fallen mask in the lagoon' },
  '/events': { name: 'city', fx: 0.6, alt: 'A city on the water at dusk' },
  '/cup': { name: 'night', fx: 0.56, alt: 'A city on the water at night, with a giant fallen mask in the lagoon' },
  '/watch': { name: 'arena', fx: 0.5, alt: 'A stone arena chained between cliffs above the clouds' },
  '/owner': { name: 'night', fx: 0.56, alt: 'A city on the water at night' },
  '/enter': { name: 'city', fx: 0.6, alt: 'A city on the water at dusk' },
  '/terms': { name: 'bowl', fx: 0.66, alt: '' },
  '/characters': { name: 'city', fx: 0.6, alt: 'A giant fallen mask lying in a lagoon in the middle of a city at dusk' },
  '/leaderboard': { name: 'bowl', fx: 0.66, alt: 'A long stairway climbing to a giant burning cup above the clouds' },
  '/rules': { name: 'arena', fx: 0.5, alt: 'A stone arena chained between cliffs above the clouds' },
  '/host': { name: 'arena', fx: 0.5, alt: 'A stone arena chained between cliffs above the clouds' }
};
