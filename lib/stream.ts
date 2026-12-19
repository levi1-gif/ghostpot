// Live links. The video itself stays with YouTube or Twitch, and GhostPot only keeps which one to show. 'ghostpot' is a stream on GhostPot itself, see server/air.ts.
export type Stream = { site: 'youtube' | 'twitch' | 'ghostpot'; id: string };
export const HERE = 'ghostpot:here';
const NOT_CHANNELS = ['videos', 'directory', 'settings', 'downloads', 'p', 'popout', 'moderator', 'search', 'subscriptions'];

export function readLink(text: string): Stream | null {
  let u: URL; try { u = new URL(/^https?:\/\//i.test(text.trim()) ? text.trim() : `https://${text.trim()}`); } catch { return null; }
  const host = u.hostname.toLowerCase().replace(/^(www|m)\./, ''), path = u.pathname.split('/').filter(Boolean);
  if (host === 'youtu.be' || host === 'youtube.com') {
    const id = host === 'youtu.be' ? path[0] : path[0] === 'watch' ? u.searchParams.get('v') : path[0] === 'live' || path[0] === 'shorts' ? path[1] : null;
    return id && /^[\w-]{11}$/.test(id) ? { site: 'youtube', id } : null;
  }
  if (host === 'twitch.tv') return path.length === 1 && /^\w{3,25}$/.test(path[0]) && !NOT_CHANNELS.includes(path[0].toLowerCase()) ? { site: 'twitch', id: path[0].toLowerCase() } : null;
  return null;
}
export const keep = (s: Stream) => `${s.site}:${s.id}`;
export const unkeep = (s: string | null): Stream | null => { const [site, id] = (s ?? '').split(':'); return (site === 'youtube' || site === 'twitch' || site === 'ghostpot') && id ? { site, id } : null; };
export const frameOf = (s: Stream, host: string) => s.site === 'youtube' ? `https://www.youtube-nocookie.com/embed/${s.id}?autoplay=1&rel=0` : `https://player.twitch.tv/?channel=${s.id}&parent=${host}`;
export const pageOf = (s: Stream) => s.site === 'ghostpot' ? '/watch' : s.site === 'youtube' ? `https://www.youtube.com/watch?v=${s.id}` : `https://www.twitch.tv/${s.id}`;
