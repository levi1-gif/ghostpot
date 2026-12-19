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
`];
