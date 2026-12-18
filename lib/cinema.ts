type Film = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

// Moving pictures only run by themselves for people who have not asked for calm or for less data.
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

// Plays a film from the start with sound. A wide film on a tall phone is tiny, so the phone is asked to show it sideways and full.
// If it says no, the film plays right where it is.
export function roll(v: Film) {
  v.currentTime = 0; v.muted = false; v.play().catch(() => {});
  if (innerHeight <= innerWidth) return;
  if (v.requestFullscreen) v.requestFullscreen().then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape')).catch(() => {});
  else try { v.webkitEnterFullscreen?.(); } catch { /* it plays right here */ }
}
