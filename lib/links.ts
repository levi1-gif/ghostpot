// Where a player can be found outside GhostPot, if they want to be known. Only their name on each site is kept, and the address is always
// built here, so a link on a player page can never lead anywhere else.
export type Site = 'tiktok' | 'youtube' | 'twitch' | 'instagram';
export type Link = { site: Site; name: string };
export const SITES: { id: Site; name: string; host: string; ok: RegExp; at: string }[] = [
  { id: 'tiktok', name: 'TikTok', host: 'tiktok.com', ok: /^[\w.]{2,24}$/, at: 'https://www.tiktok.com/@' },
  { id: 'youtube', name: 'YouTube', host: 'youtube.com', ok: /^[\w.-]{3,30}$/, at: 'https://www.youtube.com/@' },
  { id: 'twitch', name: 'Twitch', host: 'twitch.tv', ok: /^\w{3,25}$/, at: 'https://www.twitch.tv/' },
  { id: 'instagram', name: 'Instagram', host: 'instagram.com', ok: /^[\w.]{1,30}$/, at: 'https://www.instagram.com/' }
];
// pages of these sites that are not a person
const NOBODY = ['p', 'reel', 'reels', 'explore', 'stories', 'videos', 'directory', 'watch', 'shorts', 'live', 'channel', 'c', 'user', 'feed', 'search', 'settings'];

// "@name", "name" or the address of somebody's page on that site. Gives back the name alone, or null when it is not one.
export function readName(site: Site, text: string): string | null {
  const s = SITES.find(x => x.id === site)!; let name = text.trim();
  if (/[/:]/.test(name)) {
    let u: URL; try { u = new URL(/^https?:\/\//i.test(name) ? name : `https://${name}`); } catch { return null; }
    if (u.hostname.toLowerCase().replace(/^(www|m)\./, '') !== s.host) return null;
    name = u.pathname.split('/').filter(Boolean)[0] ?? '';
    // these two always put an @ in front of a person
    if ((site === 'tiktok' || site === 'youtube') && !/^(@|%40)/.test(name)) return null;
    name = name.replace(/^%40/, '@');
  }
  name = name.replace(/^@/, '');
  return s.ok.test(name) && !NOBODY.includes(name.toLowerCase()) && !name.toLowerCase().endsWith(s.host) ? name : null;
}
export const linkTo = (l: Link) => SITES.find(x => x.id === l.site)!.at + l.name;
