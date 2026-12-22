'use client';
import { Mask } from '../components/Eyes';

// When a page breaks while it is open: the same mask as the missing page, and a way to try again. What went wrong goes to the server's log, not on screen.
export default function Broke({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="missing">
      <Mask finish="hacker" eye="#ff3048" className="bob" />
      <h1>Something broke</h1>
      <p>This page tripped up on our side. Try it again.</p>
      <button className="cut big" type="button" onClick={reset}>Try again</button>
      <a className="home-link" href="/">Back to the landing page</a>
    </main>
  );
}
