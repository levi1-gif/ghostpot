// The address of the live site, without a slash at the end. Vercel gives it, so it follows the site when the address changes.
const LIVE = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const HOME = LIVE ? `https://${LIVE}` : 'http://localhost:3000';
