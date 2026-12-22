import type { MetadataRoute } from 'next';
import { HOME } from '../lib/home';

// What search engines may read. The owner's room, a player's own profile and the server's answers are not for them, except the three lists that the
// Events, Watch and Leaderboard pages are made of. Without those, a search engine would see "We cannot reach the list right now" on each of them.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: ['/', '/api/cups', '/api/watch', '/api/ranks'], disallow: ['/owner', '/profile', '/api/'] }, sitemap: `${HOME}/sitemap.xml` };
}
