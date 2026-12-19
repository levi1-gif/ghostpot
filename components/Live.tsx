'use client';
import { useEffect, useRef, useState } from 'react';
import type { RemoteTrack, Room } from 'livekit-client';
import { kit } from '../lib/air';
import { No, api, said } from '../lib/me';

type Side = 'a' | 'b';
const Speaker = ({ on }: { on: boolean }) => <svg viewBox="0 0 22 18" width="20" height="16" aria-hidden="true"><path d="M0 6h4l6-5v16l-6-5H0z" fill="currentColor" />{on ? <path d="M13 5q3 4 0 8M16 2q6 7 0 14" fill="none" stroke="currentColor" strokeWidth="2" /> : <path d="M13 6l6 6m0-6l-6 6" fill="none" stroke="currentColor" strokeWidth="2" />}</svg>;

// A match that is live on GhostCup itself. One screen fills the place, two stand side by side, and you hear one of them at a time.
export default function Live({ match, names }: { match: string; names: Record<Side, string> }) {
  const box = useRef<HTMLDivElement>(null), a = useRef<HTMLVideoElement>(null), b = useRef<HTMLVideoElement>(null), sounds = useRef(new Map<HTMLMediaElement, Side>()), room = useRef<Room | null>(null);
  const [up, setUp] = useState<Record<Side, boolean>>({ a: false, b: false }), [ear, setEar] = useState<Side | null | undefined>(undefined), [state, setState] = useState<'opening' | 'in' | 'off'>('opening'), [wrong, setWrong] = useState(''), [hush, setHush] = useState(false), [go, setGo] = useState(0);
  // null: they turned the sound off. If the one you were hearing stops, you hear the other one
  const listen = ear === null ? null : ear && up[ear] ? ear : up.a ? 'a' : 'b', live = useRef(listen); live.current = listen;

  useEffect(() => {
    let off = false; const mine = sounds.current;
    setState('opening'); setWrong(''); setUp({ a: false, b: false });
    (async () => {
      try {
        const [{ Room, RoomEvent, Track }, seat] = await Promise.all([kit(), api<{ url: string; token: string }>(`matches/${match}/seat`, {})]);
        if (off) return;
        const r = room.current = new Room({ adaptiveStream: true }), sideOf = (who: string): Side => (who === 'player-b' ? 'b' : 'a');
        r.on(RoomEvent.TrackSubscribed, (t: RemoteTrack, _p, who) => {
          const s = sideOf(who.identity);
          if (t.kind === Track.Kind.Video) { t.attach((s === 'a' ? a : b).current!); setUp(u => ({ ...u, [s]: true })); }
          else { const el = t.attach(); el.muted = live.current !== s; mine.set(el, s); }
        }).on(RoomEvent.TrackUnsubscribed, (t: RemoteTrack, _p, who) => { t.detach().forEach(el => mine.delete(el)); if (t.kind === Track.Kind.Video) setUp(u => ({ ...u, [sideOf(who.identity)]: false })); })
          .on(RoomEvent.AudioPlaybackStatusChanged, () => setHush(!r.canPlaybackAudio))
          .on(RoomEvent.Disconnected, () => { if (!off) { setState('off'); setWrong('This stream has ended, or your internet dropped.'); } });
        await r.connect(seat.url, seat.token);
        if (off) r.disconnect(); else setState('in');
      } catch (e) { if (!off) { setState('off'); setWrong(e instanceof No ? said(e) : 'We could not open this stream. It may be full, so try again in a moment.'); } }
    })();
    return () => { off = true; room.current?.disconnect(); room.current = null; mine.clear(); };
  }, [match, go]);
  useEffect(() => { sounds.current.forEach((s, el) => { el.muted = s !== listen; }); }, [listen, up]);

  const any = up.a || up.b;
  const fill = () => {
    const v = (up.a ? a : b).current as HTMLVideoElement & { webkitEnterFullscreen?: () => void };
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (box.current?.requestFullscreen) box.current.requestFullscreen().catch(() => {});
    else try { v.webkitEnterFullscreen?.(); } catch { /* it stays where it is */ }
  };
  return (
    <div ref={box} className={`onstage ${up.a && up.b ? 'two' : ''}`}>
      {(['a', 'b'] as const).map(s => <div key={s} className="view" hidden={!up[s]}>
        <video ref={s === 'a' ? a : b} autoPlay playsInline muted aria-label={`${names[s]}’s screen, live`} />
        <button type="button" className="hear" aria-pressed={listen === s} onClick={() => { setEar(listen === s ? null : s); room.current?.startAudio().catch(() => {}); }}><Speaker on={listen === s && !hush} /><span>{names[s]}</span></button>
      </div>)}
      {any && <button type="button" className="widen" aria-label="Fill the screen" onClick={fill}><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M1 6V1h5M10 1h5v5M15 10v5h-5M6 15H1v-5" fill="none" stroke="currentColor" strokeWidth="2" /></svg></button>}
      {!any && <div className="soon-on" role="status">{state === 'off' ? <><p>{wrong}</p><button className="cut" type="button" onClick={() => setGo(go + 1)}>Try again</button></> : <p>{state === 'opening' ? 'Opening their screen.' : 'You are in. Their screen is on its way.'}</p>}</div>}
    </div>
  );
}
