'use client';
// Asks the server for news again and again, while the page is in front. Quickly while things change, and slower and slower while they do not, up to most
// milliseconds: the free plans the site runs on count every ask, and a page left open all evening asked thousands of times for the same answer.
// Coming back to the page asks at once and starts quick again. ask gives back what it got, so it can be compared with the last answer.
export function pace(ask: () => Promise<unknown>, first: number, most: number) {
  let off = false, busy = false, t = 0, wait = first, last: string | undefined;
  const go = async () => {
    clearTimeout(t);
    if (off || busy) return;
    if (!document.hidden) {
      busy = true;
      try { const seen = JSON.stringify((await ask()) ?? null); wait = seen === last ? Math.min(most, Math.round(wait * 1.5)) : first; last = seen; }
      catch { wait = Math.min(most, wait * 2); }
      finally { busy = false; }
    }
    if (!off) t = window.setTimeout(go, wait);
  };
  const back = () => { if (!document.hidden) { wait = first; go(); } };
  document.addEventListener('visibilitychange', back);
  go();
  return () => { off = true; clearTimeout(t); document.removeEventListener('visibilitychange', back); };
}
