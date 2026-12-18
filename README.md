# GhostPot

**Live: [ghostpot.vercel.app](https://ghostpot.vercel.app)**

Knockout cups for people who play eFootball, EA FC, Mortal Kombat, COD Mobile and Free Fire. Twenty players enter, they play 1v1 until one is left, and the winner takes the pot. Everybody wears a mask: other players only ever see a ghost name and a character.

**It is free.** Everybody starts with 2,000 coins and gets more for free when they run out. Coins cannot be bought, sold or turned into money. Practice ghosts fill empty places so a cup can always start, and they are always marked as practice.

![The home page](docs/home.jpg)

| Play | Make your ghost |
|---|---|
| ![A match about to be played](docs/play.jpg) | ![The character maker](docs/ghost.jpg) |

## Try it

You need Node 24 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. There is nothing else to set up: a small Postgres runs inside the app and keeps its files in `.data`.

- Press **Play**, go in as a guest, and enter a cup.
- Against a practice ghost there is no game to play, so just say how it ended. Say "I won" when they say they won too, and you will see how a disagreement is settled.
- Open `/owner` to see the owner's page: disagreements to settle, the coin record, and who is behind each mask.

To put it online, follow [docs/going-online.md](docs/going-online.md).

## What it does

- **Cups.** The server draws the bracket, runs five rounds and gives the winner the pot.
- **Who won.** Both players answer without seeing the other's answer. From the quarter-finals on, each also needs a score screen. If the answers differ, recordings go to the owner. Nobody can win by getting friends to vote.
- **Free matches with a friend**, from an invite link.
- **Pick when to play.** Either player can ask for another time, and it changes once the other agrees.
- **Watch.** Players paste a YouTube or Twitch link and the match appears on the Watch page.
- **Make your ghost.** 86,240 characters from painted parts, kept on your account.
- **Leaderboard** for each game. Practice ghosts are marked, and skipping to the final does not count.

## How it is built

Next.js 16, React 19, TypeScript and GSAP, with Postgres behind it. No UI kit, ORM or sign-in library.

| Folder | What is in it |
|---|---|
| `app` | Pages, styles and the HTTP endpoints in `app/api` |
| `components` | Each screen and its animation |
| `server` | The rules: cups, matches, coins, players |
| `lib` | What the pages and the server share |
| `tests` | 20 tests that play real cups against a real database, and one that keeps page styles apart |

The parts I would point to first are in [docs/how-it-works.md](docs/how-it-works.md): a coin record that cannot be edited, what happens when forty people rush for three places, and how a cup moves on with no background worker.

```bash
npm test
```

## Not included

Real money, on purpose. There is no way to pay in, cash out or win a prize worth money.

GhostPot is not connected to any of the games or companies named here.
