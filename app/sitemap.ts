import type { MetadataRoute } from 'next';

// The list of public pages for search engines. The address is the one Vercel gives the live site, so it follows the site if the address changes.
// Player and cup pages are left out: they come and go, and most of them ask not to be listed.
const HOME = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000';
const PAGES: [path: string, often: 'daily' | 'weekly' | 'monthly', weight: number][] = [
  ['/', 'weekly', 1], ['/events', 'daily', 0.9], ['/play', 'weekly', 0.8], ['/watch', 'daily', 0.8], ['/leaderboard', 'daily', 0.7], ['/join', 'daily', 0.6],
  ['/characters', 'monthly', 0.6], ['/host', 'monthly', 0.6], ['/rules', 'monthly', 0.5], ['/enter', 'monthly', 0.4], ['/terms', 'monthly', 0.3]
];
export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map(([path, often, weight]) => ({ url: HOME + path, changeFrequency: often, priority: weight }));
}
