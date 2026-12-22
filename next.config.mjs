import { readdirSync } from 'node:fs';

// What the browser is told about every page. Scripts, styles, pictures and data only come from GhostCup itself, only YouTube and Twitch may play
// inside our pages, and nobody may put ours inside theirs. Next's own start-up scripts are written into the page, so those are allowed.
const DEV = process.env.NODE_ENV !== 'production';
// live streams on GhostCup itself travel through LiveKit. Its addresses are only let in when it is switched on
const AIR = process.env.LIVEKIT_URL ? ' https://*.livekit.cloud wss://*.livekit.cloud' : '';
const rules = [
  "default-src 'self'", `script-src 'self' 'unsafe-inline'${DEV ? " 'unsafe-eval'" : ''}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "media-src 'self'", "font-src 'self'", `connect-src 'self'${AIR}${DEV ? ' ws:' : ''}`,
  'frame-src https://www.youtube-nocookie.com https://player.twitch.tv', "frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'"
];
const headers = [
  { key: 'x-content-type-options', value: 'nosniff' },
  { key: 'x-frame-options', value: 'DENY' },
  { key: 'cross-origin-opener-policy', value: 'same-origin' },
  { key: 'referrer-policy', value: 'strict-origin-when-cross-origin' },
  { key: 'strict-transport-security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'permissions-policy', value: `camera=(), microphone=(${AIR ? 'self' : ''}), geolocation=(), payment=()` },
  { key: 'content-security-policy', value: rules.join('; ') }
];
// Pictures and the trailer stay on a visitor's phone for a week, so coming back costs no data and no waiting. After that the old one still shows at once
// while the phone looks for a new one. So a picture that changes needs a new file name, or people who have been here keep seeing the old one.
// Only files that are really there are named, a few at a time: Vercel puts the same rule on a "not found" answer, and a gap must not stay for a week.
const WEEK = 7 * 24 * 60 * 60, few = (all, n) => Array.from({ length: Math.ceil(all.length / n) }, (_, i) => all.slice(i * n, i * n + n));
const keep = DEV ? [] : ['art', 'video'].flatMap(dir => few(readdirSync(new URL(`./public/${dir}`, import.meta.url)).filter(f => /^[\w@.-]+$/.test(f)), 40).map(names => `/${dir}/:file(${names.map(f => f.replace(/[.-]/g, '\\$&')).join('|')})`)).map(source => ({ source, headers: [{ key: 'cache-control', value: `public, max-age=${WEEK}, stale-while-revalidate=${WEEK}` }] }));
export default {
  // Next's own floating badge sat on top of the Menu button while designing
  devIndicators: false,
  poweredByHeader: false,
  serverExternalPackages: ['@electric-sql/pglite'],
  // a picture sent as proof brings its own, stricter rules, and these would replace them
  // and the server's answers are for our own pages to show, never a search result of their own
  headers: async () => [{ source: '/((?!api/owner/proofs).*)', headers }, { source: '/api/:path*', headers: [{ key: 'x-robots-tag', value: 'noindex' }] }, ...keep]
};
