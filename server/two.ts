import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { encode } from 'uqr';
import { HOUR, now } from './clock.ts';
import type { Q } from './db.ts';
import { limit } from './limit.ts';
import { print, type Who } from './players.ts';
import { Stop } from './stop.ts';

// ---- 2-step sign-in ----
// A 6-digit code from an app on the owner's phone, as well as the password. It is the usual kind (RFC 6238): a new code every 30 seconds,
// made from a secret only this server and that phone know, so any authenticator app reads it, and so does the iPhone's own Passwords app.
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', STEP = 30_000;
export const toB32 = (b: Buffer) => {
  let bits = 0, v = 0, out = '';
  for (const x of b) { v = ((v << 8) | x) & 0xffff; bits += 8; while (bits >= 5) { out += B32[(v >>> (bits - 5)) & 31]; bits -= 5; } }
  return bits ? out + B32[(v << (5 - bits)) & 31] : out;
};
const fromB32 = (s: string) => {
  let bits = 0, v = 0; const out: number[] = [];
  for (const c of s) { const i = B32.indexOf(c); if (i < 0) continue; v = ((v << 5) | i) & 0xffff; bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } }
  return Buffer.from(out);
};
export const codeAt = (secret: string, step: number) => {
  const at = Buffer.alloc(8); at.writeBigUInt64BE(BigInt(step));
  const h = createHmac('sha1', fromB32(secret)).update(at).digest(), o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0');
};
// Which 30 seconds the code belongs to, or nothing. The one before and the one after count too, for a phone clock that is a little off
export const stepOf = (secret: string, raw: unknown) => {
  const code = String(raw ?? '').replace(/\D/g, ''); if (code.length !== 6) return null;
  const t = Math.floor(now().getTime() / STEP);
  for (const s of [t, t - 1, t + 1]) if (timingSafeEqual(Buffer.from(codeAt(secret, s)), Buffer.from(code))) return s;
  return null;
};
const wrong = () => new Stop(401, 'two-wrong', 'That code is not right. It changes every 30 seconds, so type the one showing now.');

// Signing in: the password was right, now the code. A code works once. The owner who lost their phone types the owner's key instead,
// which turns 2-step sign-in off until they turn it on again in their room
export const OWNER_KEY = () => process.env.OWNER_KEY_PRINT || '56s9MvxsRCmiVDJh8vsoLQ_QeqyJ5GG2_cSigIUeE8o';
export const isOwnerKey = (raw: unknown) => { const typed = String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 40); return !!typed && timingSafeEqual(createHash('sha256').update(print(typed)).digest(), createHash('sha256').update(OWNER_KEY()).digest()); };
export async function secondStep(q: Q, id: string, secret: string, f: { otp?: unknown; key?: unknown }) {
  if (String(f.key ?? '').trim()) {
    const [p] = await q<{ owner: boolean }>('select owner from players where id = $1', [id]);
    if (!p?.owner || !isOwnerKey(f.key)) throw new Stop(401, 'two-wrong', 'That is not the owner’s key.');
    await q('update people set two = null, two_new = null, two_step = null where player_id = $1', [id]); return;
  }
  if (!String(f.otp ?? '').trim()) throw new Stop(401, 'two', 'Type the 6-digit code from the app on your phone.');
  await limit(q, `otp:${id}`, 10, HOUR);   // somebody who has the password cannot go through the codes one by one. The owner's key above still works
  const step = stepOf(secret, f.otp); if (step === null) throw wrong();
  const [used] = await q('update people set two_step = $2 where player_id = $1 and (two_step is null or two_step < $2) returning 1', [id, step]);
  if (!used) throw wrong();   // the same code a second time
}

// In the owner's room. Turning it on: a new secret waits until a code from the phone shows the phone has it
export async function twoStart(q: Q, me: Who) {
  const [p] = await q<{ two: string | null }>('select two from people where player_id = $1', [me.id]);
  if (!p) throw new Stop(403, 'guest', 'A guest has no password to protect.'); if (p.two) throw new Stop(409, 'on', '2-step sign-in is already on.');
  const secret = toB32(randomBytes(20)), uri = `otpauth://totp/${encodeURIComponent(`GhostCup:${me.name}`)}?secret=${secret}&issuer=GhostCup&algorithm=SHA1&digits=6&period=30`;
  await q('update people set two_new = $2 where player_id = $1', [me.id, secret]);
  return { secret, uri, qr: encode(uri, { ecc: 'M', border: 0 }).data.map(row => row.map(on => (on ? '1' : '0')).join('')) };
}
// The phone has it: 2-step sign-in is on, and every other phone and computer signed in to this account is signed out
export async function twoOn(q: Q, me: Who, token: string, otp: unknown) {
  const [p] = await q<{ two_new: string | null }>('select two_new from people where player_id = $1', [me.id]);
  if (!p?.two_new) throw new Stop(409, 'gone', 'Start again: press Turn it on.');
  const step = stepOf(p.two_new, otp); if (step === null) throw wrong();
  await q('update people set two = two_new, two_new = null, two_step = $2 where player_id = $1', [me.id, step]);
  await q('delete from sessions where player_id = $1 and token <> $2', [me.id, print(token)]);
}
// Turning it off takes a code from the phone too, so somebody at an open laptop cannot
export async function twoOff(q: Q, me: Who, otp: unknown) {
  const [p] = await q<{ two: string | null }>('select two from people where player_id = $1', [me.id]);
  if (!p?.two) return;
  await secondStep(q, me.id, p.two, { otp });
  await q('update people set two = null, two_new = null, two_step = null where player_id = $1', [me.id]);
}
export const twoIsOn = async (q: Q, me: Who) => !!(await q<{ on: boolean }>('select two is not null as on from people where player_id = $1', [me.id]))[0]?.on;
