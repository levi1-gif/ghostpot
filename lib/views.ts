import type { Stream } from './stream.ts';

// What the server tells the site. Both sides use these, so they cannot drift apart.
export type Face = { name: string; look: string; practice: boolean };
export type Foe = Face & { won: number; lost: number };
export type MeView = { id: string; name: string; look: string; kind: 'guest' | 'google'; owner: boolean };
export type Start = { me: MeView | null; google: boolean; home: boolean };
export type CupView = { id: string; game: number; day: number; startsAt: string; status: 'open' | 'playing' | 'won'; taken: number; real: number };
export type WaitingRow = Foe & { cup: string; game: number; day: number; taken: number };
export type Said = 'won' | 'lost' | 'draw';
export type End = Said | 'void';
export type MatchView = {
  id: string; friend: boolean; game: number; round: number; code: string; invite: string | null; again: number; why: string | null; status: 'waiting' | 'ready' | 'disputed' | 'decided' | 'void';
  them: Foe | null; said: Said | null; answered: boolean; score: boolean; recording: boolean; live: Stream | null; end: End | null; how: string | null; final: boolean;
  playAt: string | null; asked: { at: string; mine: boolean } | null;
};
export type PlayView = { balance: number; cup: CupView | null; match: MatchView | null; last: MatchView | null; later: MatchView[] };
export type InviteView = { from: Face; game: number; mine: boolean; open: boolean; playAt: string | null };
export type RankRow = { place: number; name: string; look: string; won: number; lost: number; practice: boolean; waiting: boolean };
export type RanksView = { top: RankRow[]; me: RankRow | null };
export type WalletView = { balance: number; canTopUp: boolean; lines: { what: string; coins: number; game: number | null; at: string }[] };
export type Show = { id: string; match: string; game: number; round: number; friend: boolean; live: boolean; stream: Stream; from: 'a' | 'b'; a: Face; b: Face; winner: 'a' | 'b' | null };
export type WatchView = { shows: Show[]; champions: (Face & { game: number; at: string })[]; cups: CupView[] };
export type OwnerView = {
  fights: { id: string; game: number; round: number; code: string; a: string; b: string; again: number; since: string; proofs: { id: string; side: 'a' | 'b'; kind: string; link: string | null }[] }[];
  money: { made: number; fees: number; pots: number; players: number; bank: number; off: number };
  people: { id: string; name: string; look: string; kind: string; since: string; won: number; lost: number; balance: number }[];
  live: { id: string; game: number; names: [string, string]; links: Stream[] }[];
};
