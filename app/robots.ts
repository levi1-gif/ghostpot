import type { MetadataRoute } from 'next';

// What search engines may read. The owner's room, a player's own profile and the server's answers are not for them.
const HOME = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000';
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/', disallow: ['/owner', '/profile', '/api/'] }, sitemap: `${HOME}/sitemap.xml` };
}
