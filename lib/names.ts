// The words ghost names are made from. Guests always get one of these, so nobody can write something ugly on the wall without an account.
export const FIRST = ['Quiet', 'Midnight', 'Paper', 'Lucky', 'Cold', 'Golden', 'Broken', 'Distant', 'Silent', 'Electric', 'Velvet', 'Rusty', 'Hidden', 'Crimson', 'Hollow', 'Sleepy', 'Wild', 'Iron', 'Neon', 'Bitter', 'Foggy', 'Royal', 'Dusty', 'Polite'];
export const LAST = ['Thunder', 'Signal', 'Tiger', 'Pepper', 'Engine', 'Crown', 'Shadow', 'Whistle', 'Danfo', 'Lantern', 'Comet', 'Lagoon', 'Drummer', 'Cobra', 'Mango', 'Compass', 'Riddle', 'Falcon', 'Anchor', 'Kettle', 'Rocket', 'Parrot', 'Almond', 'Ember'];
const any = (l: string[]) => l[Math.floor(Math.random() * l.length)];
export const LONGEST = 16;
export const ghostName = () => { let n = ''; do n = `${any(FIRST)} ${any(LAST)}`; while (n.length > LONGEST); return n; };
export const isGhostName = (n: string) => { const [a, b, c] = n.split(' '); return c === undefined && FIRST.includes(a) && LAST.includes(b); };
export const tidy = (n: string) => n.trim().replace(/\s+/g, ' ');
export const NAME = /^[\p{L}\p{N}][\p{L}\p{N} ]{2,15}$/u;
// The address of somebody's player page. Names have no hyphens in them, so a hyphen always stands for a space.
export const pageFor = (name: string) => `/player/${encodeURIComponent(name.replace(/ /g, '-'))}`;
export const nameIn = (part: string) => { try { const n = decodeURIComponent(part).replace(/-/g, ' '); return NAME.test(n) ? n : null; } catch { return null; } };
