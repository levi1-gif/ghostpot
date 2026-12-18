# How the server works

The browser shows things and asks for things. It is never trusted to say who won, what somebody has, or who is in a cup.

## Money

Amounts are whole units, a thousand to a coin. Every movement is a transfer with two or more lines that add up to zero, so coins can move but never appear or vanish. The database itself refuses to change or delete a line. A player's balance is the sum of their lines.

Each transfer has a key, such as "this player's entry to this cup", so the same thing can never be charged twice, even with two tabs open.

A cup takes 500 coins from 20 players. 9,000 go to the winner and 1,000 (10%) leave the game. Coins are free, and nothing turns them into money.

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

- Google sign-in uses the code flow with PKCE, a state and a nonce. The name, email and Google ID of an account are kept in their own table.
- Nothing leaves that table except when the owner presses "Show who this is", and each time that happens it is written down.
- The browser holds a random token in a cookie that scripts cannot read. The database holds only its hash.
- Every request that changes something must come from the site itself, and nobody can send too many at once.
- Guests can do everything except stream. They can keep their ghost later by adding Google.

## Endpoints

| Call | What it does |
|---|---|
| `GET /api/me`, `PUT /api/me/ghost` | Who you are, and your character |
| `POST /api/auth/guest`, `/auth/google`, `/auth/out` | In and out |
| `GET /api/cups` | Open cups and places left |
| `POST /api/cups/:id/enter`, `/leave`, `/fill`, `/skip` | Join, leave, fill with practice ghosts, jump to the final |
| `GET /api/play` | Everything the Play screen needs |
| `POST /api/friendlies`, `GET` and `POST /api/friendlies/:invite` | Make, look at and accept an invite |
| `POST /api/matches/:id/claim`, `/proof`, `/time`, `/stream`, `/quit` | Answer, send proof, change the time, go live, cancel |
| `GET /api/watch`, `GET /api/ranks` | Live matches, and the leaderboard |
| `GET /api/wallet`, `POST /api/wallet/topup` | Your coins, and more of them for free when you run out |
| `GET /api/owner` and the calls under it | Owner only |
