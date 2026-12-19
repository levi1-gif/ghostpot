import type { Link } from './links.ts';
import type { Stream } from './stream.ts';

// What the server tells the site. Both sides use these, so they cannot drift apart.
export type Face = { name: string; look: string; practice: boolean };
export type Foe = Face & { won: number; lost: number };
// tags: how other players find them in each game, by its place in GAMES
export type MeView = { id: string; name: string; look: string; kind: 'guest' | 'account'; owner: boolean; tags: Record<number, string> };
export type Start = { me: MeView | null; home: boolean };
// taken: the people in it. Practice ghosts are never counted
export type CupView = { id: string; game: number; day: number; startsAt: string; status: 'open' | 'playing' | 'won'; taken: number; practice: boolean };
export type WaitingRow = Foe & { cup: string; game: number; day: number; taken: number };
export type Said = 'won' | 'lost' | 'draw';
export type End = Said | 'void';
export type MatchView = {
  id: string; friend: boolean; game: number; round: number; code: string; invite: string | null; again: number; why: string | null; status: 'waiting' | 'ready' | 'disputed' | 'decided' | 'void';
  them: Foe | null; said: Said | null; answered: boolean; score: boolean; recording: boolean; live: Stream | null; end: End | null; how: string | null; final: boolean;
  playAt: string | null; asked: { at: string; mine: boolean } | null;
  // tag: the other player's in-game name, while the match is on. from and by: when to start, and when to have answered. prize: what this cup pays
  practice: boolean; tag: string | null; from: string | null; by: string | null; prize: number;
};
// open: the match is being shown right now, so people can write. side: the line is from one of the two players. remove: you may take it away
export type ChatLine = { id: number; name: string; look: string; text: string; side: 'a' | 'b' | null; remove: boolean };
export type ChatView = { open: boolean; lines: ChatLine[] };
// air: this GhostPot can carry a stream by itself
export type PlayView = { air: boolean; balance: number; cup: CupView | null; match: MatchView | null; last: MatchView | null; later: MatchView[]; alone: number | null };   // alone: the game of a cup nobody else joined
export type InviteView = { from: Face; game: number; mine: boolean; open: boolean; playAt: string | null };
export type RankRow = { place: number; name: string; look: string; won: number; lost: number; waiting: boolean };
export type RanksView = { top: RankRow[]; me: RankRow | null };
// Everything anybody may see about one player. games: in the order of GAMES. place: on the leaderboard of all games, null before their first cup match.
// matches: the last cup matches between two people. in: the cup they have a place in. live: their match is on the Watch page right now
export type PlayerView = {
  name: string; look: string; guest: boolean; since: string; links: Link[]; won: number; lost: number; place: number | null; cups: { game: number; at: string }[];
  games: { won: number; lost: number }[]; matches: { won: boolean; game: number; round: number; at: string; them: Face }[]; in: { game: number; day: number } | null; live: boolean;
};
export type WalletView = { balance: number; canTopUp: boolean; lines: { what: string; coins: number; game: number | null; at: string }[] };
// from: whose screen it is. both: the two of them are live here, so both screens are on
export type Show = { id: string; match: string; game: number; round: number; friend: boolean; live: boolean; stream: Stream; from: 'a' | 'b'; both: boolean; a: Face; b: Face; winner: 'a' | 'b' | null };
// a match fans can still back, and what is behind each side so far
export type Side = Face & { coins: number };
export type Backing = { match: string; game: number; round: number; until: string; a: Side; b: Side; mine: 'a' | 'b' | null };
// what this fan has backed in the last day. paid: what they got back, null while it is still being played
export type Backed = { match: string; game: number; a: string; b: string; side: 'a' | 'b'; coins: number; paid: number | null; winner: 'a' | 'b' | null };
export type WatchView = { air: boolean; shows: Show[]; champions: (Face & { game: number; at: string })[]; cups: CupView[]; backing: Backing[]; backed: Backed[] };
export type OwnerView = {
  fights: { id: string; game: number; round: number; code: string; a: string; b: string; again: number; since: string; proofs: { id: string; side: 'a' | 'b'; kind: string; link: string | null }[] }[];
  money: { made: number; fees: number; pots: number; players: number; bank: number; off: number };
  people: { id: string; name: string; look: string; kind: string; since: string; won: number; lost: number; balance: number; closed: boolean; links: Link[] }[];
  live: { id: string; game: number; names: [string, string]; links: Stream[] }[];
};
