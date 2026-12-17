import { ENTRY, FEE, PLACES, PROOF_FROM, ROUNDS, naira } from '../lib/data';

// Draft terms in plain words, for the version that runs on test naira. A lawyer has to check and finish them before real money moves.
const SHORT = ['All money here is test money. It is worth nothing outside GhostPot.', 'You are 18 or older, and you have one account.', `Every player pays the same to enter a cup. The winner gets the pot, minus ${FEE * 100}%.`, 'The two players and, if needed, a referee decide who won. Nobody else.', 'Other people only see your mask. GhostPot knows who you are.'];
const PARTS: [string, string[]][] = [
  ['Test money', [`Everything on GhostPot runs on test naira. You start with ${naira(20000)}, and you can top up for free. You cannot buy it, and cashing it out pays nothing.`, 'We never ask for your bank details or your card.']],
  ['Who can play', ['You must be 18 or older.', 'One person, one account. A guest can try everything except streaming, but a guest ghost only lives in one browser.']],
  ['Your mask', ['Players and fans see your ghost name, your mask and your record. They never see your email or real name.', 'GhostPot keeps the Google account you signed in with, so people who cheat can be found. We only share it when the law says we must.', 'Trying to find out who another ghost is, or telling others, gets your account closed.']],
  ['Practice ghosts', ['Practice ghosts are run by GhostPot, and they are always marked as practice. They take the empty places so a cup can start.', 'There is nobody behind them, so you say how that match ended yourself. Those matches count on the leaderboard too, for as long as GhostPot runs on test money.']],
  ['Cups and the pot', [`Every player pays the same entry before the cup starts, ${naira(ENTRY)} in a cup of ${PLACES}. It is held until the cup has a winner.`, 'The draw is random. You can leave and get your money back until the cup is full. If a cup is cancelled, everybody gets their full entry back.', 'A cup starts when it is full, or at the time it shows. Practice ghosts then take the places that are left.', 'Free matches against a friend have no entry and no prize.']],
  ['Our fee', [`GhostPot takes ${FEE * 100}% of the pot when a cup has a winner. A cancelled cup has no fee.`]],
  ['Who won', ['Both players say how the match ended, without seeing the other answer. If the answers are the same, the winner goes through.', 'A cup match has to be played and answered within 20 minutes, or after the time you both agreed on in the next 24 hours. When one player has answered, the other has 5 minutes. Whoever does not answer is out.', 'A cup match needs a winner. After a draw, both players play a decider.', `From the ${ROUNDS[PROOF_FROM].toLowerCase()}s on, both players must also send the final score screen.`, 'If the answers are different, the cup waits. Both players send a recording that starts with the match code. A referee decides from those, and cannot see names.', 'If no referee answers within 30 minutes, the player who sent a recording goes through. If both did, they play again. After two replays without proof, the server tosses a coin.']],
  ['No ganging up', ['Friends, fans and other players have no vote on a result. Many reports against one person change nothing without proof.', 'Two accounts working together, losing on purpose, or lying about a result means losing your place in the cup and any winnings from it, and can close every account involved.']],
  ['Streaming', ['If you stream, the video stays on your own YouTube or Twitch channel, and people can see the name of that channel. Use one without your real name.', 'Only show your own match. We can take any stream off GhostPot at any time.']],
  ['Fans who back a side', ['GhostPot does not take bets. A licensed betting company will run that part, under its own terms, and it stays closed until that company has signed.', 'That company checks your age and who you are, holds your money and pays you.', 'Players, referees and GhostPot staff can never bet on a cup they are part of.']],
  ['Fair play', ['No cheats, hacks, second accounts or letting somebody else play for you.', 'No threats, hate or pressure. We can pause a payout while we check a match.']],
  ['Look after yourself', ['Take breaks. If playing for a prize, even a test one, stops being fun, stop for a while.']],
  ['The games', ['The games belong to the companies that make them. GhostPot is not connected to them, and their rules still apply to you.']]
];

export default function Terms() {
  return (
    <div className="words-of">
      <p className="draft">Draft. A lawyer needs to check these terms before real money is ever used here.</p>
      <h3>The short version</h3>
      <ul className="brief">{SHORT.map(s => <li key={s}>{s}</li>)}</ul>
      <ol>{PARTS.map(([t, ps]) => <li key={t}><h3>{t}</h3>{ps.map(p => <p key={p}>{p}</p>)}</li>)}</ol>
    </div>
  );
}
