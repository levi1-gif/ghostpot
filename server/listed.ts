import type { EventView } from '../lib/views.ts';
import { db } from './db.ts';
import { eventsListed } from './views.ts';

// The events for pages the server writes itself: the plain list on /events and the sitemap. Read at most once a minute, so asking for the sitemap over and
// over cannot keep the database busy. While the site is being built there is no list yet: building never touches the real database.
let kept: Promise<EventView[]> | null = null, at = 0;
export function listed(): Promise<EventView[]> {
  if (process.env.NEXT_PHASE === 'phase-production-build') return Promise.resolve([]);
  if (!kept || Date.now() - at > 60_000) { at = Date.now(); kept = db().then(d => eventsListed(d.q)); kept.catch(() => { kept = null; }); }
  return kept;
}
