import type { MetadataRoute } from 'next';
import { HOME } from '../lib/home';
import { listed } from '../server/listed';

// The list of public pages for search engines, and every event with a page of its own. Player pages are left out: most of them ask not to be listed.
export const dynamic = 'force-dynamic';
const PAGES: [path: string, often: 'daily' | 'weekly' | 'monthly', weight: number][] = [
  ['/', 'weekly', 1], ['/events', 'daily', 0.9], ['/play', 'weekly', 0.8], ['/watch', 'daily', 0.8], ['/leaderboard', 'daily', 0.7], ['/join', 'daily', 0.6],
  ['/characters', 'monthly', 0.6], ['/host', 'monthly', 0.6], ['/rules', 'monthly', 0.5], ['/enter', 'monthly', 0.4], ['/terms', 'monthly', 0.3]
];
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // when the database cannot be reached, the pages alone are still worth sending
  const events = await listed().catch(e => { console.error('sitemap', e); return []; });
  return [...PAGES.map(([path, often, weight]) => ({ url: HOME + path, changeFrequency: often, priority: weight })), ...events.map(e => ({ url: `${HOME}/cup/${e.id}`, changeFrequency: 'daily' as const, priority: 0.8 }))];
}
