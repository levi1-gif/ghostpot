# How the server works

The browser shows things and asks for things. It is never trusted to say who won, what somebody has, or who is in a cup.

## Money

Amounts are whole units, a thousand to a coin. Every movement is a transfer with two or more lines that add up to zero, so coins can move but never appear or vanish. The database itself refuses to change or delete a line. A player's balance is the sum of their lines.

Each transfer has a key, such as "the prize of this cup", so the same thing can never be paid twice, even with two tabs open.

An evening cup is free to enter. A prize is written down when the cup is made, so it is the same with two players or twenty, and the site puts it up and keeps none of it. Coins are only ever won, and nobody can withdraw them or turn them into money. It used to work differently: players put coins in and the winner took most of them. When that changed, every coin still sitting in a cup went back to whoever put it there.

## Cups

A real cup only has people in it. It starts when it is full, or at its time if at least two people are in. Somebody drawn against an empty place goes straight through, and that does not count on the leaderboard. Somebody who turns up alone is told so, and the cup moves to its next evening.

An event is a cup the owner makes, with a name, a time and a prize of its own. It can have a price to enter (`cups.fee`), paid in coins people have won. In a team event the captain pays it once, for everybody. It moves from the player to the account `entries` when the place is taken, so it is used up and never becomes part of the prize. Leaving before the start, or the event being called off, puts exactly that move back. The page sends along the price it showed, so nobody pays one they did not see. It holds 4, 8, 16 or 32 players or teams, and it only starts at its time. If fewer come than it needs, it is called off. In a team event the captain takes one place for everybody, and the people in the team at that moment are written down, so nobody can be swapped in later. Once somebody is in, the game and the team size cannot change and the prize can only go up.

An event can also have a prize that is not coins. That is switched off until the owner turns it on, because the site pays nobody: the owner hands the prize over and marks it. Only accounts can enter those, never the owner, and no match in them is ever settled by chance.

A practice cup is one person and 19 practice ghosts. It takes no coins, pays nothing and never touches the leaderboard, so there is nothing to farm.

## Teams

A team is one captain and up to four more. In a match each captain stands for their side, so answering, changing the time and going live work the same as in a 1v1. Who played on which side is written down when the match starts, so leaving a team later does not change an old match. Team matches are free, and they do not count on the leaderboard.

A captain's page says "still looking" every few seconds. Two teams are matched when they play the same game and each is the size the other asked for, and the one that has waited longest goes first. Taking somebody out changes the team's link, so they cannot walk back in with the old one.

## Gifts

Gift coins are for real money one day, so they are kept in accounts of their own. Nothing moves between them and the coins people win in cups. Nobody can send a gift to themselves, or to somebody in the same cup or match. Until a payment company is connected the server refuses every gift on the live site.

## Rushes

Anything that changes a cup locks that cup's row first. When forty people press Enter for three places at once, three get in and the rest are told it is full. There is a test that does exactly this.

## Time, without a background worker

Cups need things to happen on their own: one starts in the evening, or somebody never answers. There is no worker for that. Whenever anybody looks at a cup, the server first works out everything that was due by now, in order, and saves it. The result is the same whether someone looked after a minute or a day, and it runs on free hosting.

## Who won

1. Each player answers "I won", "I lost" or "A draw" and cannot see the other's answer.
2. If the answers agree, it is settled. A draw is played again with a new code.
3. From the quarter-finals on, a player must add a score screen before answering.
4. If the answers differ, both are asked for a recording that starts with that match's code. The owner sees "Player 1" and "Player 2", not their names, and decides.
5. If the owner does not decide in 30 minutes, a player who sent a recording beats one who did not. If both sent one, or neither did, they play again, and after that a draw of lots ends it.

Somebody who does not answer in time is out, so nobody can hold up a cup.

## Match times

A cup match can move by up to a day and a friendly by up to two weeks. The old time stands until both agree.

## Sign in and privacy

- An account is an email and a password. The password and the recovery code are kept only as scrypt hashes. A wrong password and an unknown email get the same answer in about the same time.
- GhostCup sends no emails. The recovery code, shown once, is the only way back into an account. Using it signs out every other browser.
- Trying passwords, recovery codes, owner's keys or links one after another is stopped after a few goes.
- Passwords people use everywhere are refused, and so are phone numbers, your ghost name and your email. Changing a password asks for the old one and signs out every other browser.
- Each browser keeps a random number after signing out. When two accounts have been used in one browser, the owner sees it. It can still be two people who share a phone, so nothing is banned by itself.
- The owner can suspend an account for some days or ban it. A suspended one opens again by itself.
- Emails live in their own table. The only person who can see one is the owner, one at a time, and each time it is written down.
- An in-game name is shown to the player you are matched with, until the match is over, and to nobody else.
- Pictures and links sent as proof are deleted after a week.
- The browser holds a random token in a cookie that scripts cannot read. The database holds only its hash.
- Every request that changes something must come from the site itself, and nobody can send too many at once.
- No other site can put a GhostCup page inside its own. The browser is told to load scripts, styles and data only from GhostCup, and to let only YouTube and Twitch play inside a page. When live streaming is switched on, LiveKit's addresses are let in too.
- What people write next to a match is deleted after a week. Links are refused, and the two players and the owner can remove any line.
- Guests can do everything except stream and add links to their profile. They can keep their ghost later by adding an email and a password.

## Live streams

A player can paste a YouTube or Twitch link, or go live on GhostCup itself. The second one needs three LiveKit keys (see [going-online.md](going-online.md)). Without them it is not offered, and the rest of the site works the same.

- The player's browser shares one screen or window, with its sound, at up to 720p. Only computers can do this: phone browsers cannot share a screen, so phones and consoles use YouTube or Twitch.
- `server/air.ts` hands out passes that last five minutes. A player's pass can only send a screen, its sound and a microphone. A fan's pass can only watch. Neither carries a name.
- Each match has one room. When both players are live, fans see both screens in it and pick whose sound they hear. The two players cannot open their own match.
- The player's browser says "still here" every 20 seconds. After 75 seconds without it the stream leaves the Watch page. A stream also ends with the match, when the owner takes it down, and after two hours.
- GhostCup records nothing.
- Fans can write next to any match that is being shown (`server/chat.ts`). Everybody can read, and only accounts can write.

## Endpoints

| Call | What it does |
|---|---|
| `GET /api/me`, `PUT /api/me/ghost` | Who you are, and your character |
| `PUT /api/me/tag` | Your in-game name for one game |
| `PUT /api/me/links` | Your TikTok, YouTube, Twitch and Instagram names, if you want to be known. Accounts only, and empty ones come off |
| `POST /api/auth/up`, `/in`, `/out`, `/forgot`, `/password` | Make an account, sign in, sign out, use a recovery code, change a password |
| `POST /api/auth/guest`, `/auth/keep` | Play as a guest, and turn a guest into an account |
| `GET /api/cups` | Open cups and places left |
| `GET /api/cups/:id` | One cup: who is in it and who plays who. No match codes and no in-game names |
| `GET /api/tickets` | Your own tickets |
| `POST /api/cups/:id/enter`, `/leave` | Join a cup, or leave it before it starts |
| `POST /api/cups/practice`, `/cups/:id/skip` | Start a practice cup, and jump to its final |
| `GET /api/play` | Everything the Play screen needs |
| `POST /api/friendlies`, `GET` and `POST /api/friendlies/:invite` | Make, look at and accept an invite |
| `POST /api/matches/:id/claim`, `/proof`, `/time`, `/stream`, `/quit` | Answer, send proof, change the time, go live, cancel |
| `POST`, `PUT`, `DELETE /api/matches/:id/live` | Go live on GhostCup itself, say "still here", and stop |
| `POST /api/matches/:id/seat` | A pass to watch a match that is live here |
| `GET`, `POST`, `DELETE /api/matches/:id/chat` | Read, write and remove lines next to a match |
| `GET`, `POST`, `PUT`, `DELETE /api/teams` | Your team: see it, make it, say how many you want to face, leave it |
| `GET`, `POST /api/teams/door/:link` | What is behind a team's link, and going through it |
| `POST /api/teams/look`, `/teams/rivals/:id` | Look for a match, or pick a team that is looking |
| `POST /api/gifts`, `/api/matches/:id/gift` | Send a gift. Switched off on the live site |
| `GET /api/watch`, `GET /api/ranks` | Live matches, and the leaderboard |
| `GET /api/wallet` | Your coins, and every time they moved |
| `POST /api/owner/claim` | Become the owner with the key, once |
| `GET /api/owner` and the calls under it | Owner only |
| `POST /api/owner/events`, `PUT`, `DELETE /api/owner/events/:id` | Make an event, change it, call it off |
| `POST`, `PUT /api/owner/games` | Add a game, hide one or show it again |
| `POST /api/owner/tickets` | Whose ticket has this code |
| `PUT /api/owner/prizes` | What an evening cup pays, and whether real prizes are on |

Every player also has a page at `/player/Their-Name`. It is drawn on the server from `playerPage` in `server/views.ts`, and holds only their ghost, how many matches they played, won, drew and lost in each game, their last ten, the cup they are waiting in and the links they added themselves. Practice ghosts and closed accounts have no page. Links are kept as a name on one of the four sites and the address is built in `lib/links.ts`, so nobody can put any other address on the site.
