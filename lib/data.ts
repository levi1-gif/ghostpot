export const GAMES = [
  { name: 'eFootball', rule: 'One match. Full-time score counts.', team: 'One co-op match. Full-time score counts.' },
  { name: 'EA FC', rule: 'One match. Full-time score counts.', team: 'One co-op match. Full-time score counts.' },
  { name: 'Mortal Kombat', rule: 'First to 2 rounds.', team: 'Take turns, one fight each. Most wins takes it.' },
  { name: 'COD Mobile', rule: '1v1 duel. First to 3 rounds.', team: 'Private room, team against team. Best of 3 maps.' },
  { name: 'Free Fire', rule: '1v1 custom room. First to 4 rounds.', team: 'Custom room, team against team. First to 4 rounds.' }
];
// Anything that is not on the list. Whoever starts the match types its name. Cups, practice ghosts and the leaderboard are only for the games above.
export const OTHER = GAMES.length;
export const gameName = (game: number, title?: string | null) => GAMES[game]?.name ?? title ?? 'Another game';
export const ruleOf = (game: number, team = false) => (game === OTHER ? 'Agree how you win before you start.' : team ? GAMES[game].team : GAMES[game].rule);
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
// A cup: up to 20 players drop free coins in the pot, they knock each other out in 1v1 matches, and the last one standing takes the pot. GhostPot keeps FEE of it.
// Change the entry, the places or the fee here and every page follows.
export const ENTRY = 500;
export const PLACES = 20;
export const FEE = 0.1;
// what is in the pot with this many players in, and what the winner gets out of it
export const potOf = (players: number) => ENTRY * players;
export const prizeOf = (players: number) => Math.round(potOf(players) * (1 - FEE));
export const POT = potOf(PLACES);   // a full cup
export const PRIZE = prizeOf(PLACES);
// What a viewer can send a player. Gift coins are their own thing and never go into a cup, see server/gifts.ts. mask: how it looks, when it is not just coins
export const GIFTS: { name: string; coins: number; mask?: Finish }[] = [{ name: 'A coin', coins: 10 }, { name: 'A handful', coins: 50 }, { name: 'Bone mask', coins: 100, mask: 'bone' }, { name: 'Gold mask', coins: 500, mask: 'king' }];
// Coins are free. Nobody can buy them, and they cannot be turned into money
export const START = 2000;   // what every new player gets, and gets again when they run out
export const amount = (n: number) => Math.round(n).toLocaleString('en-US');
export const coins = (n: number) => amount(n) + ' coins';
export const DAYS = ['Tonight', 'Friday', 'Saturday'];
// the same words in the middle of a sentence
export const dayIn = (n: number) => (n ? DAYS[n] : 'tonight');
// 20 places: eight of them play a first round, the draw sends the other twelve straight to the last 16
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

// The first ten practice ghosts, run by GhostPot and marked as practice everywhere. look is their ghost (see lib/look).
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
// The pages, with the words the menu and the footer use for them.
export const PAGES: { name: string; href: string }[] = [
  { name: 'Home', href: '/' },
  { name: 'Play', href: '/play' },
  { name: 'Cups', href: '/join' },
  { name: 'Watch', href: '/watch' },
  { name: 'Ranks', href: '/leaderboard' },
  { name: 'Profile', href: '/profile' },
  { name: 'Characters', href: '/characters' },
  { name: 'Rules', href: '/rules' }
];

// Which painted scene stands behind each page.
export const SCENE_OF: Record<string, { name: 'pot' | 'arena' | 'city' | 'night'; fx: number; alt: string }> = {
  '/': { name: 'pot', fx: 0.66, alt: '' },
  '/play': { name: 'arena', fx: 0.5, alt: 'Two fighters facing each other in a stone arena chained between cliffs' },
  '/join': { name: 'night', fx: 0.56, alt: 'A city on the water at night, with a giant fallen mask in the lagoon' },
  '/watch': { name: 'arena', fx: 0.5, alt: 'A stone arena chained between cliffs above the clouds' },
  '/owner': { name: 'night', fx: 0.56, alt: 'A city on the water at night' },
  '/enter': { name: 'city', fx: 0.6, alt: 'A city on the water at dusk' },
  '/terms': { name: 'pot', fx: 0.66, alt: '' },
  '/characters': { name: 'city', fx: 0.6, alt: 'A giant fallen mask lying in a lagoon in the middle of a city at dusk' },
  '/leaderboard': { name: 'pot', fx: 0.66, alt: 'A long stairway climbing to a giant burning pot above the clouds' },
  '/rules': { name: 'arena', fx: 0.5, alt: 'A stone arena chained between cliffs above the clouds' }
};
