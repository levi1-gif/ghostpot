import type { Link } from './links.ts';
import type { Stream } from './stream.ts';

// What the server tells the site. Both sides use these, so they cannot drift apart.
export type Face = { name: string; look: string; practice: boolean };
export type Foe = Face & { won: number; lost: number };
// tags: how other players find them in each game, by its place in GAMES. tagOn: what each of those names is for, a place in DEVICES
export type MeView = { id: string; name: string; look: string; kind: 'guest' | 'account'; owner: boolean; tags: Record<number, string>; tagOn: Record<number, number> };
// What the owner decided. hidden: places in GAMES that are off the site. added: games of their own. prize: what an evening cup pays. real: events may have prizes that are not coins
export type Shelf = { hidden: number[]; added: { name: string; rule: string; team: string }[]; prize: number; real: boolean };
export type Start = { me: MeView | null; home: boolean; shelf: Shelf };
// taken: the people in it, or the teams. Practice ghosts are never counted. prize: coins for the winner, and for each of them in a team, set before the start
// event: its name, when the owner set it up. title: the game, when it is not on our list. size: how many play on each side. gift: a real prize, in words. fee: what one place costs in won coins, 0 when it is free. device: what it is played on, a place in DEVICES
export type CupView = { id: string; game: number; day: number; startsAt: string; status: 'open' | 'playing' | 'won' | 'off'; taken: number; practice: boolean; prize: number; event: string | null; title: string | null; places: number; size: number; gift: string | null; fee: number; device: number };
// least: how many must come. faces: the first few who are in. yours: you have a place in it. winner: a player or a team
export type EventView = CupView & { event: string; about: string; least: number; faces: { name: string; look: string }[]; yours: boolean; winner: { name: string; look: string; team: boolean } | null };
// A place in a cup, on paper. code: only the ghost it belongs to and the owner ever get it. state: still in it, out of it, won it, or it was called off
export type TicketView = { cup: CupView; code: string; at: string; name: string; look: string; team: string | null; state: 'in' | 'out' | 'won' | 'off' };
// Who plays who in a cup, for anybody to look at. Codes and in-game names are never in here. practice: nobody took this place. you: it is yours, or your team's. page: they have a page of their own to open
export type DrawSide = Face & { you: boolean; page: boolean };
// a and b: null until the match before it is over. state: waiting for somebody, on now, with the referee, over, over with nobody going through, called off. won: who went through. walk: the other place was empty, so nobody had to play. from: when they start
export type DrawMatch = { id: string; round: number; slot: number; a: DrawSide | null; b: DrawSide | null; state: 'waits' | 'on' | 'judged' | 'over' | 'none' | 'off'; won: 'a' | 'b' | null; walk: boolean; live: boolean; from: string | null };
// in: everybody who has a place, in the order they came
export type DrawView = { cup: CupView & { least: number }; yours: boolean; winner: DrawSide | null; in: DrawSide[]; matches: DrawMatch[] };
export type WaitingRow = Foe & { cup: string; game: number; day: number; taken: number };
export type Said = 'won' | 'lost' | 'draw';
export type End = Said | 'void';
// one person in a team. tag: how to find them inside the game
export type Mate = Face & { captain: boolean; you: boolean; tag: string | null };
// same: they have not said how many they want to face, so it is as many as they are. join and dare: the codes in the team's two links, dare only for the captain
export type TeamView = { name: string; game: number; title: string | null; device: number; size: number; against: number; same: boolean; captain: boolean; join: string; dare: string | null; looking: boolean; won: number; lost: number; mates: Mate[] };
// a team that is looking for a match right now. fits: the player's own team is the size they want
export type TeamRow = { id: string; name: string; game: number; title: string | null; size: number; against: number; looks: string[]; won: number; lost: number; fits: boolean };
export type TeamsView = { team: TeamView | null; rivals: TeamRow[] };
// what is behind a team's link: a place in the team, or a match against it
export type DoorView = { kind: 'join' | 'dare'; team: string; game: number; title: string | null; device: number; size: number; against: number; captain: Face; mine: boolean; open: boolean; yours: { name: string; game: number; title: string | null; device: number; size: number; captain: boolean } | null };
export type MatchView = {
  // title: what they play when it is not a game on our list. gifts: the coins viewers have sent you in this match
  id: string; friend: boolean; game: number; title: string | null; gifts: number; round: number; code: string; invite: string | null; again: number; why: string | null; status: 'waiting' | 'ready' | 'disputed' | 'decided' | 'void';
  // teams: everybody on both sides, when it is a match between teams. captain: you answer for yours
  teams: { mine: { name: string; mates: Mate[] }; theirs: { name: string; mates: Mate[] }; captain: boolean } | null;
  // maybe: while there is nobody across from you yet, the two who are playing for that place
  them: Foe | null; maybe: string[]; said: Said | null; answered: boolean; score: boolean; recording: boolean; live: Stream | null; end: End | null; how: string | null; final: boolean;
  playAt: string | null; asked: { at: string; mine: boolean } | null;
  // tag: the other player's in-game name, while the match is on. from and by: when to start, and when to have answered. until: a cup match cannot be moved past this. prize: what this cup pays
  practice: boolean; tag: string | null; from: string | null; by: string | null; until: string | null; prize: number; event: string | null; gift: string | null;
};
// open: the match is being shown right now, so people can write. side: the line is from one of the two players. remove: you may take it away
// gift: it is not words, it is coins somebody sent
export type ChatLine = { id: number; name: string; look: string; text: string; side: 'a' | 'b' | null; remove: boolean; gift: { coins: number; to: string } | null };
export type ChatView = { open: boolean; lines: ChatLine[] };
// air: this GhostCup can carry a stream by itself
// ticket: theirs, for that cup. A practice cup has none. team: they are in one. alone: the game of a cup nobody else joined. off: an event they were in that was called off. captain: the place in the cup is theirs to give up. hereFrom: when they can say they are here. asks: it is time to say it, by the clock of the server and not of their phone. here: they have. missed: the name of a cup that started without them, because they never said it
export type PlayView = { air: boolean; balance: number; cup: (CupView & { captain: boolean; here: boolean; asks: boolean; hereFrom: string }) | null; ticket: TicketView | null; match: MatchView | null; last: MatchView | null; later: MatchView[]; team: boolean; alone: number | null; off: string | null; missed: string | null };
export type InviteView = { from: Face; game: number; title: string | null; mine: boolean; open: boolean; playAt: string | null };
export type RankRow = { place: number; name: string; look: string; won: number; lost: number; waiting: boolean };
export type RanksView = { top: RankRow[]; me: RankRow | null };
export type Tally = { won: number; drawn: number; lost: number };
// Everything anybody may see about one player. The numbers are every match they finished against people: in cups, with friends and in a team.
// games: in the order of GAMES. others: games that are not on our list, by the name they typed. of: how many of each kind. place: on the leaderboard of all games, where only cup matches count, so null before the first one.
// matches: the last ten. sizes: how many stood on their side and on the other, in a team match, and them carries the other team's name then. in: the cup they have a place in. gifts: can they be sent one, and all they have been sent. live: their match is on the Watch page right now
export type PlayerView = {
  name: string; look: string; guest: boolean; since: string; links: Link[]; won: number; drawn: number; lost: number; of: { cup: number; friend: number; team: number }; place: number | null; cups: { event: string | null; game: number; title: string | null; size: number; at: string }[];
  games: Tally[]; others: (Tally & { title: string })[]; matches: { end: 'won' | 'drawn' | 'lost'; game: number; title: string | null; round: number; kind: 'cup' | 'friend' | 'team'; sizes: [number, number] | null; at: string; them: Face }[]; in: { id: string; event: string | null; game: number; day: number } | null; live: boolean; gifts: { open: boolean; got: number };
};
// gifts: gift coins to send, and the ones people sent you. null while gifts are shut. test: they are test coins
export type GiftPurse = { send: number; earned: number; test: boolean };
export type WalletView = { balance: number; gifts: GiftPurse | null; lines: { what: string; coins: number; game: number | null; title: string | null; event: string | null; at: string }[] };
// from: whose screen it is. both: the two of them are live here, so both screens are on
// teams: how many play on each side, in a match between teams. a and b carry the teams' names then
export type Show = { id: string; match: string; game: number; title: string | null; teams: [number, number] | null; round: number; friend: boolean; live: boolean; stream: Stream; from: 'a' | 'b'; both: boolean; a: Face; b: Face; winner: 'a' | 'b' | null };
export type WatchView = { air: boolean; gifts: boolean; shows: Show[]; champions: (Face & { game: number; title: string | null; event: string | null; team: boolean; at: string })[]; cups: CupView[]; events: EventView[] };
// The owner's room, and whether 2-step sign-in is on for the owner's own account
export type OwnerRoom = OwnerView & { two: boolean };
// Turning 2-step sign-in on: the secret, the link a phone opens, and the picture to scan as rows of 1s and 0s
export type TwoStart = { secret: string; uri: string; qr: string[] };
export type OwnerView = {
  fights: { id: string; game: number; title: string | null; event: string | null; round: number; code: string; a: string; b: string; again: number; since: string; proofs: { id: string; side: 'a' | 'b'; kind: string; link: string | null }[] }[];
  money: { made: number; fees: number; cups: number; entries: number; players: number; gifts: number; bank: number; off: number };
  people: { id: string; name: string; look: string; kind: string; since: string; won: number; lost: number; balance: number; shut: { until: string | null } | null; twins: string[]; links: Link[] }[];
  live: { id: string; game: number; title: string | null; names: [string, string]; links: Stream[] }[];
  // stuck: it should have started, and something went wrong
  events: (EventView & { kind: 'cash' | 'merch' | 'gadget' | null; stuck: boolean })[];
  // real prizes somebody won. given: when you said you handed it over
  give: { id: string; event: string; gift: string; at: string; given: string | null; to: { id: string; name: string; look: string }[] }[];
  games: { name: string; builtin: boolean; hidden: boolean; rule: string; team: string }[]; prize: number; real: boolean;
  // schools, companies and groups who asked us to run their cup. size and budget are places in HOST_SIZES and HOST_BUDGETS
  hosts: { id: string; who: string; game: string; size: number; day: string | null; budget: number; name: string; reach: string; at: string; done: boolean }[];
};
