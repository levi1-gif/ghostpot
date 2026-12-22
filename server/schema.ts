// The whole database. Each entry runs once, in order, the first time the server meets a database that has not had it yet.
// To change something later, add a new entry at the end. Never edit an old one.
export const STEPS = [`
-- What everyone may see of a player: a ghost name and a ghost. Who is behind it lives in "people".
create table players (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('google', 'guest', 'practice')),
  name text not null,
  look text not null,
  adult_at timestamptz,
  terms_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index players_name on players (lower(name));

-- The real account behind a mask. Only the owner's page reads this, and every look is written down in "looks".
create table people (
  player_id uuid primary key references players,
  google_id text not null unique,
  email text not null,
  real_name text,
  created_at timestamptz not null default now()
);
create table looks (
  id bigserial primary key,
  owner_id uuid not null references players,
  player_id uuid not null references players,
  at timestamptz not null
);

-- Only fingerprints of the cookies are kept, so a stolen copy of this table signs nobody in.
create table sessions (
  token text primary key,
  player_id uuid not null references players,
  expires_at timestamptz not null
);
create table sign_ins (
  state text primary key,
  verifier text not null,
  nonce text not null,
  form jsonb not null,
  expires_at timestamptz not null
);
create table tries (key text not null, slot bigint not null, n int not null, primary key (key, slot));

create table records (
  player_id uuid not null references players,
  game smallint not null,
  won int not null default 0,
  lost int not null default 0,
  primary key (player_id, game)
);

create table cups (
  id uuid primary key default gen_random_uuid(),
  game smallint not null,
  day smallint not null,
  starts_at timestamptz not null,
  status text not null check (status in ('open', 'playing', 'won')),
  winner uuid references players,
  created_at timestamptz not null,
  full_at timestamptz,
  won_at timestamptz
);
-- one cup at a time takes entries for each game and day
create unique index cups_open on cups (game, day) where status = 'open';

create table seats (
  id uuid primary key default gen_random_uuid(),
  cup_id uuid not null references cups,
  player_id uuid not null references players,
  at timestamptz not null,
  lost_in smallint,
  unique (cup_id, player_id)
);
create index seats_player on seats (player_id);

-- A cup of 20 has 19 of these, all made by the draw. A free match between friends is one with no cup.
create table matches (
  id uuid primary key default gen_random_uuid(),
  cup_id uuid references cups,
  game smallint not null,
  round smallint not null,
  slot smallint not null,
  a uuid references players,
  b uuid references players,
  code text not null,
  invite text unique,
  status text not null check (status in ('waiting', 'ready', 'disputed', 'decided', 'void')),
  said_a text check (said_a in ('won', 'lost', 'draw')),
  said_b text check (said_b in ('won', 'lost', 'draw')),
  said_a_at timestamptz,
  said_b_at timestamptz,
  practice_says text check (practice_says in ('agree', 'disagree')),
  -- when they play: play_at is agreed, asked_at is what one of them has asked for
  play_at timestamptz,
  asked_at timestamptz,
  asked_by uuid references players,
  stream_a text,
  stream_b text,
  winner uuid references players,
  how text,
  again smallint not null default 0,
  again_why text,
  created_at timestamptz not null,
  ready_at timestamptz,
  disputed_at timestamptz,
  decided_at timestamptz,
  check (winner is null or winner = a or winner = b),
  check (a <> b)
);
create unique index matches_slot on matches (cup_id, round, slot);
create index matches_a on matches (a);
create index matches_b on matches (b);

create table proofs (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references matches,
  player_id uuid not null references players,
  kind text not null check (kind in ('score', 'recording')),
  again smallint not null,
  mime text,
  body bytea,
  link text,
  at timestamptz not null,
  unique (match_id, player_id, kind, again)
);

-- Every step a cup or a match takes, and who or what caused it.
create table events (
  id bigserial primary key,
  cup_id uuid,
  match_id uuid,
  what text not null,
  detail text,
  at timestamptz not null
);
create index events_cup on events (cup_id);

-- The money record. A transfer moves kobo between accounts, and its lines always add up to nothing.
-- Accounts: player:<id>, cup:<id>, house (our fee), mint (where test naira comes from), bank (cashed out).
create table transfers (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  what text not null,
  cup_id uuid references cups,
  at timestamptz not null
);
create table lines (
  id bigserial primary key,
  transfer_id uuid not null references transfers,
  account text not null,
  amount bigint not null check (amount <> 0)
);
create index lines_account on lines (account);
create index lines_transfer on lines (transfer_id);

create function no_rewriting() returns trigger language plpgsql as $$
begin raise exception 'the money record cannot be changed, only added to'; end $$;
create trigger lines_fixed before update or delete on lines for each row execute function no_rewriting();
create trigger transfers_fixed before update or delete on transfers for each row execute function no_rewriting();

create function must_balance() returns trigger language plpgsql as $$
begin
  if (select sum(amount) from lines where transfer_id = new.transfer_id) <> 0 then raise exception 'transfer % does not balance', new.transfer_id; end if;
  return null;
end $$;
create constraint trigger lines_balance after insert on lines deferrable initially deferred for each row execute function must_balance();
`, `
-- Accounts are an email and a password now. Passwords and recovery codes are only kept scrambled.
alter table players drop constraint players_kind_check;
update players set kind = 'account' where kind = 'google';
alter table players add constraint players_kind_check check (kind in ('account', 'guest', 'practice'));
alter table players add column owner boolean not null default false;
alter table players add column closed_at timestamptz;
alter table people alter column google_id drop not null;
alter table people add column password text;
alter table people add column recovery text;
create unique index people_email on people (lower(email));

-- How the other player finds you inside each game.
create table tags (
  player_id uuid not null references players,
  game smallint not null,
  tag text not null,
  at timestamptz not null,
  primary key (player_id, game)
);

-- A practice cup is one person and 19 practice ghosts. No coins go in or out, and it says nothing on the leaderboard.
alter table cups add column practice boolean not null default false;
-- Places in a real cup are for people only. One that somebody was already playing alone against practice ghosts carries on as practice.
delete from seats s using cups c, players p where c.id = s.cup_id and c.status = 'open' and p.id = s.player_id and p.kind = 'practice';
update cups c set practice = true where c.status = 'playing' and (select count(*) from seats s join players p on p.id = s.player_id where s.cup_id = c.id and p.kind <> 'practice') < 2;
-- The leaderboard starts again from the cup matches that two people really played.
delete from records;
insert into records (player_id, game, won, lost)
  select x.p, x.game, sum(x.w), sum(1 - x.w) from (
    select unnest(array[m.a, m.b]) as p, m.game, unnest(array[(m.winner = m.a)::int, (m.winner = m.b)::int]) as w
    from matches m join players a on a.id = m.a join players b on b.id = m.b
    where m.cup_id is not null and m.status = 'decided' and m.winner is not null and m.how in ('agreed', 'referee', 'proof', 'late') and (m.said_a is not null or m.said_b is not null) and a.kind <> 'practice' and b.kind <> 'practice'
  ) x group by x.p, x.game;

-- Fans who put coins behind one side of a match. paid is what they got back, empty until the match is over.
create table backs (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references matches,
  player_id uuid not null references players,
  side text not null check (side in ('a', 'b')),
  coins int not null check (coins > 0),
  at timestamptz not null,
  paid int,
  unique (match_id, player_id)
);
create index backs_player on backs (player_id);
create index events_who on events (detail) where what in ('entered', 'alone');
`, `
-- Where a player can be found outside GhostPot. Empty until they choose to be known. Only their name on each site is here, never a whole address.
create table links (
  player_id uuid not null references players,
  site text not null check (site in ('tiktok', 'youtube', 'twitch', 'instagram')),
  name text not null,
  at timestamptz not null,
  primary key (player_id, site)
);
`, `
-- Who is live on GhostPot itself, and when their browser last said so. No picture or sound is ever kept.
create table airs (
  match_id uuid not null references matches,
  side text not null check (side in ('a', 'b')),
  since timestamptz not null,
  at timestamptz not null,
  primary key (match_id, side)
);
-- What people say next to a match on the Watch page. Gone after a week.
create table chat (
  id bigint generated always as identity primary key,
  match_id uuid not null references matches,
  player_id uuid not null references players,
  text text not null,
  at timestamptz not null
);
create index chat_match on chat (match_id, id);
create index chat_at on chat (at);
`, `
-- A team is a few people with one captain. Everybody in it got in through its join link. The other link calls another team out.
create table teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  game smallint not null,
  title text,
  captain uuid not null references players,
  -- how many they want to face. Empty means as many as they are
  against smallint check (against between 1 and 5),
  join_code text not null unique,
  dare_code text not null unique,
  -- looking for a match: when the captain's page last said so, and since when
  looking_at timestamptz,
  looking_since timestamptz,
  created_at timestamptz not null,
  closed_at timestamptz
);
create unique index teams_name on teams (lower(name)) where closed_at is null;
-- one team at a time for everybody
create table members (
  player_id uuid primary key references players,
  team_id uuid not null references teams,
  at timestamptz not null
);
create index members_team on members (team_id);
-- In a match between teams, a and b are the two captains. Everybody who plays in it, captains too, is in lineups.
-- what they play when it is not a game on our list
alter table matches add column title text;
alter table matches add column team_a uuid references teams;
alter table matches add column team_b uuid references teams;
create index matches_team_a on matches (team_a) where team_a is not null;
create index matches_team_b on matches (team_b) where team_b is not null;
create table lineups (
  match_id uuid not null references matches,
  player_id uuid not null references players,
  side text not null check (side in ('a', 'b')),
  primary key (match_id, player_id)
);
create index lineups_player on lineups (player_id);

-- Gift coins from a viewer to a player. They sit in accounts of their own, gift:<id> to send and earned:<id> received, and never mix with the coins that pay for cups. match_id is the match they were watching, empty when it was sent from the player's page.
create table gifts (
  id bigint generated always as identity primary key,
  match_id uuid references matches,
  sender uuid not null references players,
  receiver uuid not null references players,
  coins int not null check (coins > 0),
  at timestamptz not null,
  check (sender <> receiver)
);
create index gifts_match on gifts (match_id, id);
create index gifts_sender on gifts (sender, at);
create index gifts_receiver on gifts (receiver);

-- Nobody can put coins behind a side any more. Coins that were still waiting there go back to whoever put them in.
insert into transfers (key, what, at) select 'unback:' || id, 'back refund', now() from backs where paid is null;
insert into lines (transfer_id, account, amount)
  select t.id, x.account, x.amount from backs b join transfers t on t.key = 'unback:' || b.id
  cross join lateral (values ('match:' || b.match_id, -1000::bigint * b.coins), ('player:' || b.player_id, 1000::bigint * b.coins)) as x (account, amount) where b.paid is null;
update backs set paid = coins where paid is null;
`, `
-- A closed account is banned. With a time here it is only suspended, and opens again by itself.
alter table players add column closed_until timestamptz;
-- Which browsers an account has been used in, so one person with several accounts can be seen. mark is the fingerprint of a random cookie, and says nothing about the phone or the person.
create table browsers (
  mark text not null,
  player_id uuid not null references players,
  at timestamptz not null,
  primary key (mark, player_id)
);
create index browsers_player on browsers (player_id);
`, `
-- Cups are free to enter. Every cup has one prize, set before anybody comes in, and it does not change with how many people come.
alter table cups add column prize int not null default 0 check (prize >= 0);
update cups set prize = 10000 where status <> 'won' and not practice;
update cups c set prize = l.amount / 1000 from transfers t join lines l on l.transfer_id = t.id where t.key = 'prize:' || c.id and c.status = 'won' and l.account = 'player:' || c.winner;
-- Coins people had put into a cup that is not over yet go back to them.
insert into transfers (key, what, cup_id, at) select 'free:' || s.id, 'refund', c.id, now() from seats s join cups c on c.id = s.cup_id join transfers t on t.key = 'entry:' || s.id where c.status in ('open', 'playing');
insert into lines (transfer_id, account, amount) select n.id, l.account, -l.amount from transfers n join transfers e on e.key = 'entry:' || substr(n.key, 6) join lines l on l.transfer_id = e.id where n.key like 'free:%';
-- The name changed. This is how a stream on the site itself is written down.
update matches set stream_a = 'ghostcup:here' where stream_a = 'ghostpot:here';
update matches set stream_b = 'ghostcup:here' where stream_b = 'ghostpot:here';
`, `
-- Events: cups the owner sets up, with a name, a day, a size and a prize of their own. event is that name, and it is empty for the evening cups.
-- prize is what each winner gets in coins. gift is a real prize in words, like a shirt, which the owner hands over: given_at is when they did.
alter table cups drop constraint cups_status_check;
alter table cups add constraint cups_status_check check (status in ('open', 'playing', 'won', 'off'));
alter table cups add column event text;
alter table cups add column title text;
alter table cups add column places smallint not null default 20 check (places between 2 and 32);
alter table cups add column size smallint not null default 1 check (size between 1 and 5);
alter table cups add column least smallint not null default 2 check (least >= 2);
alter table cups add column about text;
alter table cups add column gift_kind text check (gift_kind in ('cash', 'merch', 'gadget'));
alter table cups add column gift text;
alter table cups add column given_at timestamptz;
alter table cups add column made_by uuid references players;
drop index cups_open;
create unique index cups_open on cups (game, day) where status = 'open' and event is null;
create index cups_events on cups (starts_at) where event is not null;
-- In a team event the captain has the seat, and everybody who plays with them is in squads, captains too.
alter table seats add column team_id uuid references teams;
create table squads (
  cup_id uuid not null references cups,
  player_id uuid not null references players,
  captain uuid not null references players,
  primary key (cup_id, player_id)
);
create index squads_player on squads (player_id);
drop index events_who;
create index events_who on events (detail) where what in ('entered', 'alone', 'called off');
-- Games the owner added, and games on our own list they took off the site. builtin is the place on that list.
create table shelf (
  name text primary key,
  builtin smallint unique,
  rule text,
  team_rule text,
  hidden boolean not null default false,
  at timestamptz not null
);
create unique index shelf_name on shelf (lower(name));
-- One row. prize: what an evening cup pays. real_prizes: may an event have a prize that is not coins
create table settings (
  one boolean primary key default true check (one),
  prize int not null default 10000 check (prize between 1 and 1000000),
  real_prizes boolean not null default false
);
insert into settings (one) values (true);
`, `
-- Everybody with a place in a cup has a ticket with a code of its own. In a team event everybody in the team has one.
create table tickets (
  code text primary key,
  cup_id uuid not null references cups,
  player_id uuid not null references players,
  at timestamptz not null,
  unique (cup_id, player_id)
);
create index tickets_player on tickets (player_id);
-- People who were already in. The codes use the same letters as the new ones: nothing that looks alike
insert into tickets (code, cup_id, player_id, at)
  select translate(upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)), '0125', 'XYWT'), x.cup_id, x.player_id, x.at
  from (select s.cup_id, s.player_id, s.at from seats s union select k.cup_id, k.player_id, s.at from squads k join seats s on s.cup_id = k.cup_id and s.player_id = k.captain) x
  join cups c on c.id = x.cup_id join players p on p.id = x.player_id where not c.practice and c.status in ('open', 'playing') and p.kind <> 'practice';
`, `
-- What one place in an event costs, in coins people have won. 0 is free, and the evening cups always are.
alter table cups add column fee int not null default 0 check (fee >= 0);
`, `
-- Schools, companies and game groups who want GhostCup to run a cup for them. Only the owner sees these.
-- size and budget are places in HOST_SIZES and HOST_BUDGETS. done_at: when the owner marked it answered
create table hosts (
  id uuid primary key default gen_random_uuid(),
  who text not null,
  game text not null,
  size smallint not null,
  day date,
  budget smallint not null,
  name text not null,
  reach text not null,
  at timestamptz not null,
  done_at timestamptz
);
create index hosts_at on hosts (at desc);
`, `
-- 2-step sign-in. "two" is the secret the account's phone app also has, kept once a code from that app has shown it works.
-- "two_new" waits while it is being set up. "two_step" is the last 30 seconds a code was used for, so one code cannot sign in twice
alter table people add column two text;
alter table people add column two_new text;
alter table people add column two_step bigint;
`, `
-- What a cup, an in-game name and a team are for: 1 a phone, 2 a console or PC, 0 any of them, or nobody has said. The evening cups say it from now on.
alter table cups add column device smallint not null default 0 check (device between 0 and 2);
update cups set device = case when game in (0, 3, 4) then 1 else 2 end where event is null and not practice and status = 'open';
alter table tags add column device smallint not null default 0 check (device between 0 and 2);
alter table teams add column device smallint not null default 0 check (device between 0 and 2);
update teams set device = 1 where game in (3, 4);
-- When somebody with a place said "I'm here", in the last minutes before the start. Whoever never does is left out of the draw
alter table seats add column here_at timestamptz;
`];
