'use client';
import type { LocalTrack, Room } from 'livekit-client';
import { No, api, box } from './me.ts';

// Sending your screen to the Watch page. This lives outside the Play screen, so moving between its steps, or to another page, does not cut you off.
export type Air = { match: string; on: boolean; watching: number; voice: boolean };
export const air = box<Air>(() => null);
// phones cannot share their screen from a website, so they are never offered it
export const canShare = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia && !/Android|iPhone|iPad/i.test(navigator.userAgent);

// the part that carries the video is big, so it only loads for somebody who is about to send or watch
let loaded: Promise<typeof import('livekit-client')> | null = null;
export const kit = () => (loaded ??= import('livekit-client').catch(e => { loaded = null; throw e; }));

let room: Room | null = null, beat = 0;
const leaving = () => { const a = air.get(); if (a) fetch(`/api/matches/${a.match}/live`, { method: 'DELETE', keepalive: true }).catch(() => {}); };
const sure = (e: BeforeUnloadEvent) => { if (air.get()?.on) e.preventDefault(); };

// false: they closed the browser's own window without picking a screen
export async function goOnAir(match: string) {
  if (air.get()) return false;
  const { Room, RoomEvent, Track, TrackEvent, VideoPreset, createLocalScreenTracks } = await kit().catch(() => { throw new No('We cannot reach GhostPot. Check your internet and try again.', 'offline'); });
  let tracks: LocalTrack[];
  try {
    // 720p at 30 pictures a second, with the game's own sound left as it is
    tracks = await createLocalScreenTracks({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, resolution: { width: 1280, height: 720, frameRate: 30 }, contentHint: 'motion', systemAudio: 'include', selfBrowserSurface: 'exclude', surfaceSwitching: 'include' });
  } catch (e) {
    if ((e as Error).name === 'NotAllowedError' || (e as Error).name === 'AbortError') return false;
    throw new No('This browser could not share your screen. Try Chrome or Edge on a computer.', 'share');
  }
  air.set({ match, on: false, watching: 0, voice: false });
  const r = room = new Room({ dynacast: true });
  try {
    const { url, token } = await api<{ url: string; token: string }>(`matches/${match}/live`, {});
    const count = () => { const a = air.get(); if (a) air.set({ ...a, watching: [...r.remoteParticipants.values()].filter(p => p.identity.startsWith('fan-')).length }); };
    r.on(RoomEvent.ParticipantConnected, count).on(RoomEvent.ParticipantDisconnected, count).on(RoomEvent.Disconnected, () => { if (room === r) offAir(); });
    await r.connect(url, token, { autoSubscribe: false });
    // the size is capped so a month of free streaming goes as far as it can. Phones and normal windows get the 480p copy, a filled screen gets 720p
    for (const t of tracks) await r.localParticipant.publishTrack(t, t.kind === Track.Kind.Video
      ? { videoCodec: 'h264', simulcast: true, screenShareEncoding: { maxBitrate: 1_300_000, maxFramerate: 30 }, screenShareSimulcastLayers: [new VideoPreset(854, 480, 700_000, 30)], degradationPreference: 'maintain-framerate' }
      : { audioPreset: { maxBitrate: 48_000 }, dtx: false });
    tracks.find(t => t.kind === Track.Kind.Video)!.on(TrackEvent.Ended, () => { if (room === r) offAir(); });
    if (room !== r) return false;   // stopped while it was still starting
    air.set({ match, on: true, watching: 0, voice: false }); count();
    // "still here". Without it the stream leaves the Watch page by itself
    beat = window.setInterval(() => api<{ on: boolean }>(`matches/${match}/live`, {}, 'PUT').then(a => { if (!a.on) offAir(); }, e => { if (e instanceof No && ['out', 'gone'].includes(e.code)) offAir(); }), 20000);
    addEventListener('pagehide', leaving); addEventListener('beforeunload', sure);
    return true;
  } catch (e) {
    tracks.forEach(t => t.stop()); await offAir();
    throw e instanceof No ? e : new No('We could not start your stream. Try again in a moment.', 'air');
  }
}
export async function offAir() {
  const r = room, a = air.get(); if (!r || !a) return;
  room = null; clearInterval(beat); removeEventListener('pagehide', leaving); removeEventListener('beforeunload', sure);
  air.set(null); await r.disconnect().catch(() => {});
  await api(`matches/${a.match}/live`, {}, 'DELETE').catch(() => {});
}
export async function speak(on: boolean) {
  try { await room?.localParticipant.setMicrophoneEnabled(on); } catch { throw new No('We could not use your microphone. Check that this site may use it.', 'voice'); }
  const a = air.get(); if (a) air.set({ ...a, voice: on });
}
