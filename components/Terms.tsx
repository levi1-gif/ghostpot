import { ENTRY, FEE, PLACES, PROOF_FROM, ROUNDS, START, amount, coins } from '../lib/data';

// Terms in plain words, for a free product played with free coins. A lawyer has not checked them yet.
const SHORT = ['GhostPot is free. Coins cannot be bought, and they cannot be turned into money.', 'You are 18 or older, and you have one account.', `Every player puts the same number of coins into a cup. The winner takes the pot, minus ${FEE * 100}%.`, 'The two players and, if needed, a referee decide who won. Nobody else.', 'Other people only see your mask. GhostPot knows who you are.'];
const PARTS: [string, string[]][] = [
  ['Coins', [`Everything on GhostPot runs on free coins. You start with ${amount(START)}, and you get more for free when you run out. Nobody can buy them, sell them or swap them for money, gift cards or anything else.`, 'We never ask for your bank details or your card. If somebody does that in our name, it is not us.']],
  ['Who can play', ['You must be 18 or older.', 'One person, one account. A guest can try everything except streaming, but a guest ghost only lives in one browser.']],
  ['Your mask', ['Players and fans see your ghost name, your mask and your record. They never see your email or real name.', 'GhostPot keeps the Google account you signed in with, so people who cheat can be found. We only share it when the law says we must.', 'Trying to find out who another ghost is, or telling others, gets your account closed.']],
  ['Practice ghosts', ['Practice ghosts are run by GhostPot, and they are always marked as practice. They take the empty places so a cup can start.', 'There is nobody behind them, so you say how that match ended yourself. Those matches count on the leaderboard too.']],
  ['Cups and the pot', [`Every player puts in the same entry before the cup starts, ${coins(ENTRY)} in a cup of ${PLACES}. It is held until the cup has a winner.`, 'The draw is random. You can leave and get your coins back until the cup is full. If a cup is cancelled, everybody gets their full entry back.', 'A cup starts when it is full, or at the time it shows. Practice ghosts then take the places that are left.', 'Free matches against a friend have no entry and no prize.']],
  [`The ${FEE * 100}%`, [`GhostPot takes ${FEE * 100}% of the coins out of the pot when a cup has a winner. A cancelled cup has no fee.`]],
  ['Who won', ['Both players say how the match ended, without seeing the other answer. If the answers are the same, the winner goes through.', 'A cup match has to be played and answered within 20 minutes, or after the time you both agreed on in the next 24 hours. When one player has answered, the other has 5 minutes. Whoever does not answer is out.', 'A cup match needs a winner. After a draw, both players play a decider.', `From the ${ROUNDS[PROOF_FROM].toLowerCase()}s on, both players must also send the final score screen.`, 'If the answers are different, the cup waits. Both players send a recording that starts with the match code. A referee decides from those, and cannot see names.', 'If no referee answers within 30 minutes, the player who sent a recording goes through. If both did, they play again. After two replays without proof, the server tosses a coin.']],
  ['No ganging up', ['Friends, fans and other players have no vote on a result. Many reports against one person change nothing without proof.', 'Two accounts working together, losing on purpose, or lying about a result means losing your place in the cup and any coins from it, and can close every account involved.']],
  ['Streaming', ['If you stream, the video stays on your own YouTube or Twitch channel, and people can see the name of that channel. Use one without your real name.', 'Only show your own match. We can take any stream off GhostPot at any time.']],
  ['Fans who back a side', ['This part is not open yet. When it opens it will use the same free coins, so nobody can win or lose money on it.', 'Nobody will be able to back a side in a cup they are playing in or refereeing.']],
  ['Fair play', ['No cheats, hacks, second accounts or letting somebody else play for you.', 'No threats, hate or pressure. We can hold the pot while we check a match.']],
  ['Look after yourself', ['Take breaks. If it stops being fun, stop for a while.']],
  ['The games', ['The games belong to the companies that make them. GhostPot is not connected to them, and their rules still apply to you.']]
];

export default function Terms() {
  return (
    <div className="words-of">
      <p className="draft">These terms are written in plain words. A lawyer has not checked them yet.</p>
      <h3>The short version</h3>
      <ul className="brief">{SHORT.map(s => <li key={s}>{s}</li>)}</ul>
      <ol>{PARTS.map(([t, ps]) => <li key={t}><h3>{t}</h3>{ps.map(p => <p key={p}>{p}</p>)}</li>)}</ol>
    </div>
  );
}
