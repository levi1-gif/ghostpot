export const GAMES = [
  { name: 'eFootball', rule: 'One match. Full-time score counts.' },
  { name: 'EA FC', rule: 'One match. Full-time score counts.' },
  { name: 'Mortal Kombat', rule: 'First to 2 rounds.' },
  { name: 'COD Mobile', rule: '1v1 duel. First to 3 rounds.' },
  { name: 'Free Fire', rule: '1v1 custom room. First to 4 rounds.' }
];
// Where each game is played on the landing page, in the order of GAMES. Every game has its own painting, cut into layers.
// at is the point of the painting to keep in view, flip turns it round, ground is the plain colour behind it, who the fighter standing in it (a place in FIGHTERS).
export const ARENAS: { art: string; layers: string[]; at: string; flip?: boolean; ground: string; who: number }[] = [
  { art: 'pitch', layers: ['bg', 'fg'], at: '50%', ground: '#93d1a5', who: 6 },
  { art: 'tunnel', layers: ['bg', 'fg'], at: '42%', ground: '#a99bea', who: 5 },
  { art: 'temple', layers: ['bg', 'fg'], at: '50%', ground: '#ff8f78', who: 4 },
  { art: 'street', layers: ['bg', 'fg'], at: '50%', ground: '#e5bd68', who: 3 },
  { art: 'island', layers: ['bg', 'fg'], at: '38%', ground: '#7fced6', who: 2 }
];
// A cup: 20 players drop free coins in the pot, they knock each other out in 1v1 matches, and the last one standing takes the pot. GhostPot keeps FEE of it.
// Change the entry, the places or the fee here and every page follows.
export const ENTRY = 500;
export const PLACES = 20;
export const FEE = 0.1;
export const POT = ENTRY * PLACES;
export const PRIZE = POT * (1 - FEE);
// Coins are free. Nobody can buy them, and they cannot be turned into money
export const START = 2000;   // what every new player gets, and gets again when they run out
export const amount = (n: number) => Math.round(n).toLocaleString('en-US');
export const coins = (n: number) => amount(n) + ' coins';
export const DAYS = ['Tonight', 'Friday', 'Saturday'];
// the same words in the middle of a sentence
export const dayIn = (n: number) => (n ? DAYS[n] : 'tonight');
// How many practice ghosts sit in each game's cup when it opens, for each of the DAYS. Real players take the places after them
export const TAKEN = [[12, 6, 3], [16, 9, 4], [19, 8, 5], [11, 7, 2], [9, 4, 3]];
// 20 players: eight of them play a first round, the draw sends the other twelve straight to the last 16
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

// The first ten practice ghosts, run by GhostPot and marked as practice everywhere. look is their ghost (see lib/look), g their wins and losses in each game, in the order of GAMES.
export const RANKS: { name: string; look: string; g: [number, number][] }[] = [
  { name: 'Quiet Storm', look: '5-1-5-5-0-5', g: [[8, 1], [12, 2], [4, 1], [5, 1], [2, 1]] },
  { name: 'Nine Lives', look: '0-1-0-0-0-0', g: [[13, 3], [6, 2], [3, 1], [2, 1], [4, 1]] },
  { name: 'Low Battery', look: '2-1-2-2-0-2', g: [[11, 3], [3, 2], [5, 2], [3, 1], [2, 1]] },
  { name: 'Third Mainland', look: '3-1-3-3-0-3', g: [[3, 2], [2, 2], [4, 3], [10, 2], [2, 2]] },
  { name: 'No Signal', look: '1-1-1-1-0-1', g: [[2, 3], [3, 2], [10, 3], [2, 2], [2, 2]] },
  { name: 'Soft Life', look: '4-1-4-4-0-4', g: [[4, 2], [8, 2], [2, 2], [1, 2], [2, 1]] },
  { name: 'Harmattan', look: '1-0-3-6-1-8', g: [[5, 2], [2, 2], [3, 2], [4, 2], [1, 2]] },
  { name: 'Night Bus', look: '6-1-6-0-0-6', g: [[1, 2], [1, 2], [1, 2], [2, 2], [7, 2]] },
  { name: 'Paper Crown', look: '2-3-1-1-2-9', g: [[3, 2], [4, 2], [1, 2], [1, 1], [1, 2]] },
  { name: 'Last Danfo', look: '5-2-2-3-0-10', g: [[2, 3], [1, 2], [1, 2], [1, 2], [3, 2]] }
];
// everybody's order in one game, or in all of them together (-1): most wins first, then fewest losses
export const ranked = (game: number) => RANKS.map(r => { const g = game < 0 ? r.g : [r.g[game]]; return { name: r.name, look: r.look, won: g.reduce((n, x) => n + x[0], 0), lost: g.reduce((n, x) => n + x[1], 0) }; }).sort((a, b) => b.won - a.won || a.lost - b.lost);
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
