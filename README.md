# GhostCup

**Live: [ghostpot.vercel.app](https://ghostpot.vercel.app)**

Knockout cups for people who play eFootball, EA FC, Mortal Kombat, COD Mobile and Free Fire. Up to twenty players enter, they play 1v1 in their own game until one is left, and the winner gets the prize. Outside the cups, friends and teams play any game they like, from 1v1 to 5v5. Players can stream their matches, and anybody can watch them on the site. Everybody wears a mask: other people see a ghost name and a character, and only the player you are matched with sees your in-game name.

**It is free.** Nobody pays money to enter anything. The evening cups cost nothing, and an event the owner sets up can have a price in coins that players have won here. Those coins are used up and never go into the prize. An evening cup has a single prize, 10,000 coins, set before anybody comes in, and it does not change with how many people play. Coins are only ever won. They cannot be bought, sold, withdrawn or turned into money, and nobody can put them on who wins. Real cups only have people in them. Practice cups are separate, cost nothing, pay nothing and never count.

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

- Press **Play**, make an account with any email, and press **Practise first**. There is no game to play against them, so just say how it ended. Set the ghost to disagree and you will see how a disagreement is settled.
- A real cup needs at least two people. Open the site in two browsers and enter the same cup with both. It starts at the time it shows, or as soon as it is full.
- Open `/owner` to see the owner's page: make events, choose the games and the prizes, settle disagreements, see the coin record, and find out who is behind each mask.

To put it online, follow [docs/going-online.md](docs/going-online.md).

## What it does

- **Accounts** with an email and a password, and nothing else to fill in. The site gives a new player a ghost and a name.
- **Cups.** The server draws the bracket, runs up to five rounds and gives the winner the whole prize. A cup starts with two people or more. If only one came, it moves to its next evening.
- **Events.** The owner makes a cup with its own name, game, time, size, prize and price to enter, for single players or for teams of up to five. Too few people, and it is called off and everybody is told. Anybody can see what is coming, and what the winner gets, on the home page and on `/events`, without signing in.
- **Who plays who.** Every cup has a page at `/cup/:id` that anybody can open. Before the start it shows who is in, and after the draw it shows every match, round by round, and who went through.
- **Tickets.** Everybody who enters gets a ticket with a code of their own, and everybody in a team gets one too. Only they and the owner can see the code, and the owner can type one in to see whose place it is.
- **Games.** The owner can hide one of the five games, or add another one for events, friend matches and teams.
- **Who won.** Both players answer without seeing the other's answer. From the quarter-finals on, each also needs a score screen. If the answers differ, recordings go to the owner. Nobody can win by getting friends to vote.
- **Free matches with a friend**, from an invite link.
- **Teams.** A captain sends one link that brings up to five people in. Then they look for another team, or send it a link. The sizes do not have to match, so 1v2 works too.
- **Any other game.** Pick "Other game" and write its name. Friends and teams can play it and stream it.
- **Pick when to play.** Either player can ask for another time, and it changes once the other agrees.
- **Stream and watch.** On a computer, players go live on GhostCup itself by sharing their screen. From a phone or console they paste a YouTube or Twitch link. Either way the match plays on the Watch page, side by side if both players are live here, with a chat next to it.
- **Profiles** with how many matches you played, won, drew and lost, which games they were, your last ten and, if you want to be known, your own links.
- **Gifts (not open yet).** Viewers will buy gift coins, send them to a player, and the player can turn them into money. They never mix with the free cup coins. It needs a payment company first, so on the live site it is switched off.
- **Make your ghost.** 86,240 characters from painted parts, kept on your account.
- **Leaderboard** for each game. Only cup matches between two people count.

## How it is built

Next.js 16, React 19, TypeScript and GSAP, with Postgres behind it. Live video goes through LiveKit, and stays switched off until you add its keys. No UI kit, ORM or sign-in library.

| Folder | What is in it |
|---|---|
| `app` | Pages, styles and the HTTP endpoints in `app/api` |
| `components` | Each screen and its animation |
| `server` | The rules: cups, matches, coins, players |
| `lib` | What the pages and the server share |
| `tests` | 63 tests. They play whole cups and events against a real database, and one keeps page styles apart |

The parts I would point to first are in [docs/how-it-works.md](docs/how-it-works.md): a coin record that cannot be edited, what happens when forty people rush for three places, and how a cup moves on with no background worker.

```bash
npm test
```

## Not included

Real money, on purpose. There is no way to pay in, cash out or win a prize worth money.

GhostCup is not connected to any of the games or companies named here.
