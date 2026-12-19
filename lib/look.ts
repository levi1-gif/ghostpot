import { FIGHTERS } from './data.ts';

// A ghost somebody made: which fighter, skin, mask, eyes, mood and background. Every number is a place in one of the lists below.
// New parts (hair, outfits, things to hold) become new lists here and new layers in Portrait.
export type Look = { body: number; skin: number; mask: number; eye: number; mood: number; back: number };

export const SKINS = [{ name: 'Deep', art: 'deep', dot: '#553021' }, { name: 'Brown', art: '', dot: '#9a5937' }, { name: 'Tan', art: 'tan', dot: '#c0804f' }, { name: 'Light', art: 'light', dot: '#dca07d' }, { name: 'Pale', art: 'pale', dot: '#ebbda8' }];
export const EYES = [{ name: 'Red', c: '#ff3048' }, { name: 'Gold', c: '#ffb02e' }, { name: 'Ice', c: '#4de8f4' }, { name: 'Lime', c: '#7dff5a' }, { name: 'Pink', c: '#ff5fa8' }, { name: 'Violet', c: '#b45cff' }, { name: 'Ember', c: '#ff7a1f' }, { name: 'White', c: '#f4f1ff' }];
export const MOODS = ['calm', 'angry', 'happy', 'lost'] as const;
export const MOOD_NAMES = ['Calm', 'Angry', 'Happy', 'Dizzy'];
const place = (name: string, art: string, at: string) => ({ name, css: `url(/art/${art}-mid.webp) ${at} / cover, url(/art/${art}-bg.webp) ${at} / cover`, art, at: parseInt(at) / 100 });
export const BACKS: { name: string; css: string; art?: string; at?: number }[] = [
  ...['Mauve', 'Coral', 'Teal', 'Mustard', 'Rose', 'Sage', 'Slate'].map((name, i) => ({ name, css: FIGHTERS[i].ground })),
  place('The City', 'city', '62% 50%'), place('The Arena', 'arena', '50% 50%'), place('The Night', 'night', '60% 50%'), place('The Great Cup', 'bowl', '68% 50%')
];
const SIZES: Record<keyof Look, number> = { body: FIGHTERS.length, skin: SKINS.length, mask: FIGHTERS.length, eye: EYES.length, mood: MOODS.length, back: BACKS.length };
const KEYS = Object.keys(SIZES) as (keyof Look)[];
export const HOW_MANY = KEYS.reduce((n, k) => n * SIZES[k], 1);

// the fighter's picture without its background
export const bodyArt = (i: number) => `/art/${FIGHTERS[i].art === 'duelist' ? 'duelist' : FIGHTERS[i].art + '-body'}.webp`;
// a fighter exactly as it was painted
export const ownLook = (i: number): Look => ({ body: i, skin: 1, mask: i, eye: i === 6 ? 0 : i, mood: 0, back: i });
export const anyLook = () => Object.fromEntries(KEYS.map(k => [k, Math.floor(Math.random() * SIZES[k])])) as Look;
// short enough to travel in a link
export const toCode = (l: Look) => KEYS.map(k => l[k]).join('-');
export const fromCode = (s: string | null): Look | null => {
  const n = (s ?? '').split('-').map(Number);
  return n.length === KEYS.length && n.every((v, i) => Number.isInteger(v) && v >= 0 && v < SIZES[KEYS[i]]) ? Object.fromEntries(KEYS.map((k, i) => [k, n[i]])) as Look : null;
};
