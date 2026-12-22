'use client';
import { useEffect, useSyncExternalStore } from 'react';
import { fromCode, ownLook, type Look } from './look.ts';
import { HERE_MINUTES, PRIZE } from './data.ts';
import type { CupView, EventView, MeView, RanksView, Shelf, Start, WaitingRow } from './views.ts';

// The server said no, in words a player can read.
export class No extends Error { code: string; constructor(message: string, code: string) { super(message); this.code = code; } }

// Talks to our own server. With something to send it posts, without it reads.
export async function api<T = { ok: true }>(path: string, send?: object | Blob, method = send === undefined ? 'GET' : 'POST'): Promise<T> {
  let r: Response;
  try { r = await fetch(`/api/${path}`, { method, cache: 'no-store', headers: send === undefined || send instanceof Blob ? undefined : { 'content-type': 'application/json' }, body: send === undefined ? undefined : send instanceof Blob ? send : JSON.stringify(send) }); }
  catch { throw new No('We cannot reach GhostCup. Check your internet and try again.', 'offline'); }
  const out = await r.json().catch(() => null);
  if (!r.ok) throw new No(out?.error ?? 'Something broke on our side. Try again in a moment.', out?.code ?? 'broke');
  return out as T;
}
export const said = (e: unknown) => (e instanceof No ? e.message : 'Something broke. Try again in a moment.');

type Store<T> = { get: () => T | null | undefined; set: (v: T | null) => void; use: () => T | null | undefined };
export function box<T>(first: () => T | null | undefined, keep: (v: T | null) => void = () => {}, wake: () => void = () => {}): Store<T> {
  let now: T | null | undefined, begun = false;
  const subs = new Set<() => void>();
  const get = () => { if (!begun) { begun = true; now = first(); } return now; };
  const set = (v: T | null) => { begun = true; now = v; keep(v); subs.forEach(f => f()); };
  const watch = (f: () => void) => { subs.add(f); wake(); return () => { subs.delete(f); }; };
  // undefined while the page is still being built on the server, or until the first answer arrives
  return { get, set, use: () => useSyncExternalStore<T | null | undefined>(watch, get, () => undefined) };
}
// Something kept in this browser only.
const kept = <T,>(key: string, area: () => Storage) => box<T>(
  () => { try { return JSON.parse(area().getItem(key) || 'null') as T | null; } catch { return null; } },
  v => { try { if (v === null) area().removeItem(key); else area().setItem(key, JSON.stringify(v)); } catch { /* private browsing: it just will not be remembered */ } });
// Something the server knows. It is asked for once, when the first part of the page needs it, and again whenever refresh is called.
function remote<T>(load: () => Promise<T>) {
  let asked: Promise<void> | null = null, at = 0;
  const refresh = () => (asked ??= load().then(v => { at = Date.now(); s.set(v); }, () => { if (s.get() === undefined) s.set(null); }).finally(() => { asked = null; }));
  const s = box<T>(() => undefined, undefined, () => { if (!at) refresh(); });
  return { ...s, refresh, age: () => Date.now() - at };
}

// ---- who is here ----
export type Me = Omit<MeView, 'look'> & { look: Look };
type Begin = { me: Me | null; home: boolean; shelf?: Shelf };
const read = (m: MeView | null): Me | null => m && { ...m, look: fromCode(m.look) ?? ownLook(0) };
export const begin = remote<Begin>(async () => { const s = await api<Start>('me'); return { ...s, me: read(s.me) }; });
// The in-game name to fill in for them. on: what this cup is played on, because the name they use on a phone is not the one on their console
export const nameFor = (who: Me | null | undefined, game: number, on = 0) => (!who || (on && who.tagOn[game] !== on) ? '' : who.tags[game] ?? '');
export const me = {
  // undefined: not known yet. null: nobody is signed in
  get: () => { const b = begin.get(); return b === undefined ? undefined : b?.me ?? null; },
  use: () => { const b = begin.use(); return b === undefined ? undefined : b?.me ?? null; },
  set: (m: Me | null) => begin.set({ home: false, ...begin.get(), me: m }),
  refresh: begin.refresh
};

// which games are on the site and what a cup pays. Until the server has answered, what it is out of the box
const PLAIN: Shelf = { hidden: [], added: [], prize: PRIZE, real: false };
export const useShelf = () => begin.use()?.shelf ?? PLAIN;

// ---- the cups, the same list on every page ----
export const cups = remote<{ cups: CupView[]; waiting: WaitingRow[]; events: EventView[] }>(() => api('cups'));
export function useCups() {
  const c = cups.use();
  useEffect(() => { if (cups.get() !== undefined && cups.age() > 8000) cups.refresh(); }, []);
  return c;
}
// How many people are in a cup.
export const placesIn = (c: { cups: CupView[] } | null | undefined, game: number, day: number) => c?.cups.find(x => x.game === game && x.day === day)?.taken ?? 0;

// ---- the leaderboard, one list for each game ----
const boards = new Map<number, ReturnType<typeof remote<RanksView>>>();
export function useRanks(game: number) {
  if (!boards.has(game)) boards.set(game, remote<RanksView>(() => api(game < 0 ? 'ranks' : `ranks?game=${game}`)));
  const b = boards.get(game)!, v = b.use();
  useEffect(() => { if (b.get() !== undefined && b.age() > 8000) b.refresh(); }, [b]);
  return v;
}

// ---- kept in this browser ----
// what somebody picked on another page before coming to Play
export type Pick = { game: number; day: number; title?: string; how?: 'friend' | 'practice' | 'team' };
export const pick = kept<Pick>('gp-pick', () => sessionStorage);
// they pressed Go live before they had a match, so the streaming choices open by themselves once it is on
export const wantLive = kept<boolean>('gp-live', () => sessionStorage);
// a ghost made before signing in, waiting to be worn
export const draft = kept<Look>('gp-look', () => sessionStorage);
export const next = kept<string>('gp-next', () => sessionStorage);
// another team's match link, opened by somebody whose team is not ready yet
export const dare = kept<string>('gp-dare', () => sessionStorage);
// the last result and the last ticket this browser has already shown, so neither comes up twice
export const shown = kept<{ last?: string; again?: string; ticket?: string }>('gp-shown', () => localStorage);
// pages that ask you to sign in first
export const LOCKED = ['/play', '/join', '/profile'];

// ---- times, in the player's own clock ----
export const clock = (iso: string) => {
  const d = new Date(iso), t = d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(':00', '').toLowerCase(), today = new Date(), days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(today).setHours(0, 0, 0, 0)) / 864e5);
  return `${days === 0 ? 'today' : days === 1 ? 'tomorrow' : days > 1 && days < 7 ? d.toLocaleDateString('en-GB', { weekday: 'long' }) : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long' })} at ${t}`;
};
// when a cup starts. Tonight stays tonight, even when it starts after midnight
// from when somebody can say they are here
export const hereAt = (iso: string) => new Date(new Date(iso).getTime() - HERE_MINUTES * 6e4).toISOString();
export const startsAt = (c: { day: number; startsAt: string }) => (c.day ? clock(c.startsAt) : clock(c.startsAt).replace(/^.* at /, 'tonight at '));
// only the hour, when it is today
export const hour = (iso: string) => clock(iso).replace(/^today at /, '');
// the first half hour at least an hour from now
export const soon = () => new Date(Math.ceil((Date.now() + 36e5) / 18e5) * 18e5);
// what a date and time field wants: local time, to the minute
export const forField = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
