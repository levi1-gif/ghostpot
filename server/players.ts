import { createHash, randomBytes, randomInt } from 'node:crypto';
import { LAST, LONGEST, NAME, ghostName, isGhostName, tidy } from '../lib/names.ts';
import { fromCode } from '../lib/look.ts';
import { DAY, MINUTE, now } from './clock.ts';
import type { Q } from './db.ts';
import { START } from '../lib/data.ts';
import { move, player as purse } from './money.ts';
import { Stop } from './stop.ts';

export type Who = { id: string; kind: 'google' | 'guest' | 'practice'; name: string; look: string; owner: boolean };
export type Form = { mode: 'up' | 'in' | 'keep'; name: string; look: string; adult: boolean; terms: boolean; next: string };
type Tx = <T>(w: (q: Q) => Promise<T>) => Promise<T>;

const secret = () => randomBytes(32).toString('base64url');
export const print = (s: string) => createHash('sha256').update(s).digest('base64url');
export const STAYS = 30 * DAY;
export const HOME_OWNER = 'owner@localhost';

const owners = () => (process.env.OWNER_EMAILS ?? '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
const owns = (email: string | null) => !!email && (owners().includes(email.toLowerCase()) || (process.env.NODE_ENV === 'development' && email === HOME_OWNER));

export async function signIn(q: Q, id: string) {
  const token = secret();
  await q('insert into sessions (token, player_id, expires_at) values ($1, $2, $3)', [print(token), id, new Date(now().getTime() + STAYS)]);
  if (!randomInt(20)) await q('delete from sessions where expires_at < $1', [now()]);
  return token;
}
export const signOut = (q: Q, token: string) => q('delete from sessions where token = $1', [print(token)]);

export async function whoIs(q: Q, token: string | undefined): Promise<Who | null> {
  if (!token) return null;
  const [p] = await q('select p.id, p.kind, p.name, p.look, e.email from sessions s join players p on p.id = s.player_id left join people e on e.player_id = p.id where s.token = $1 and s.expires_at > $2', [print(token), now()]);
  return p ? { id: p.id, kind: p.kind, name: p.name, look: p.look, owner: owns(p.email) } : null;
}

// Not a full filter, only enough to keep the obvious ones off the board. The owner sees everybody.
const UGLY = ['fuck', 'shit', 'nigg', 'cunt', 'rapist', 'hitler', 'nazi', 'porn', 'bitch', 'faggot', 'whore', 'slut', 'penis', 'pussy', 'ashawo', 'olosho'], OURS = ['ghostpot', 'admin', 'referee', 'official', 'practice'];
export function goodName(raw: unknown) {
  const n = tidy(String(raw ?? '')), flat = n.toLowerCase().replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/[^\p{L}]/gu, '');
  if (!NAME.test(n)) throw new Stop(400, 'name', 'Your ghost name needs 3 to 16 letters or numbers.');
  if ([...UGLY, ...OURS].some(w => flat.includes(w))) throw new Stop(400, 'name', 'Please pick another ghost name.');
  return n;
}
export const goodLook = (raw: unknown) => { const s = String(raw ?? ''); if (!fromCode(s)) throw new Stop(400, 'look', 'That ghost has a part we do not know.'); return s; };
const allowed = (f: { adult?: boolean; terms?: boolean }) => {
  if (f.adult !== true) throw new Stop(400, 'adult', 'You must be 18 or older to play.');
  if (f.terms !== true) throw new Stop(400, 'terms', 'Please agree to the terms first.');
};

async function make(q: Q, kind: 'google' | 'guest', name: string, look: string) {
  const [p] = await q<{ id: string }>('insert into players (kind, name, look, adult_at, terms_at, created_at) values ($1, $2, $3, $4, $4, $4) on conflict (lower(name)) do nothing returning id', [kind, name, look, now()]);
  if (!p) return null;
  await move(q, `start:${p.id}`, 'welcome', null, [['mint', -START], [purse(p.id), START]]);
  return p.id;
}

// A guest gets in with nothing but a mask. The name always comes from our own words.
export async function guest(q: Q, f: Partial<Form>) {
  allowed(f); const look = goodLook(f.look), asked = tidy(String(f.name ?? ''));
  for (let go = 0; go < 30; go++) {
    const name = !go && isGhostName(asked) ? asked : go < 15 ? ghostName() : `${LAST[randomInt(LAST.length)]} ${randomInt(1000, 100000)}`.slice(0, LONGEST);
    const id = await make(q, 'guest', name, look); if (id) return id;
  }
  throw new Error('no free guest name');
}

export async function reshape(q: Q, me: Who, look: unknown) { await q('update players set look = $2 where id = $1', [me.id, goodLook(look)]); }

// ---- Google ----
const AUTH = () => process.env.GOOGLE_AUTH_URL ?? 'https://accounts.google.com/o/oauth2/v2/auth', TOKEN = () => process.env.GOOGLE_TOKEN_URL ?? 'https://oauth2.googleapis.com/token';
export const googleOn = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
// only ever our own pages
export const inside = (to: unknown) => (typeof to === 'string' && /^\/(?![/\\])[^\s\\]*$/.test(to) ? to : '/play');

export async function toGoogle(q: Q, raw: Partial<Form>, back: string) {
  if (!googleOn()) throw new Stop(503, 'google', 'Google sign in is not switched on yet. Try it as a guest.');
  const mode = raw.mode === 'in' || raw.mode === 'keep' ? raw.mode : 'up', f: Form = { mode, name: '', look: '', adult: raw.adult === true, terms: raw.terms === true, next: inside(raw.next) };
  if (mode === 'up') {
    allowed(f); f.name = goodName(raw.name); f.look = goodLook(raw.look);
    if ((await q('select 1 from players where lower(name) = lower($1)', [f.name])).length) throw new Stop(409, 'taken', 'Somebody already wears that name. Try another one.');
  }
  const state = secret(), verifier = secret(), nonce = secret();
  await q('delete from sign_ins where expires_at < $1', [now()]);
  await q('insert into sign_ins (state, verifier, nonce, form, expires_at) values ($1, $2, $3, $4, $5)', [print(state), verifier, nonce, JSON.stringify(f), new Date(now().getTime() + 10 * MINUTE)]);
  const url = `${AUTH()}?${new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: back, response_type: 'code', scope: 'openid email profile', state, nonce, code_challenge: print(verifier), code_challenge_method: 'S256', prompt: 'select_account' })}`;
  return { url, state };
}

type Claims = { iss: string; aud: string; exp: number; nonce: string; sub: string; email: string; email_verified: boolean; name?: string };

// Google sends the player back with a code. Swap it for who they are, then find their ghost or make it.
export async function fromGoogle(tx: Tx, q: Q, a: { code: string; state: string; cookie: string | undefined; back: string; me: Who | null }) {
  if (!a.state || a.state !== a.cookie) throw new Stop(400, 'state', 'That sign in did not start in this browser.');
  const [s] = await q<{ verifier: string; nonce: string; form: Form }>('delete from sign_ins where state = $1 and expires_at > $2 returning verifier, nonce, form', [print(a.state), now()]);
  if (!s) throw new Stop(400, 'state', 'That sign in took too long.');
  const r = await fetch(TOKEN(), { method: 'POST', signal: AbortSignal.timeout(10000), headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code: a.code, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, redirect_uri: a.back, grant_type: 'authorization_code', code_verifier: s.verifier }) });
  if (!r.ok) { console.error('google refused the code', r.status); throw new Stop(502, 'google', 'Google did not finish the sign in.'); }
  const { id_token } = await r.json() as { id_token: string };
  // it came straight from Google over a private connection, so its signature does not need checking again, but what it says does
  const c = JSON.parse(Buffer.from(id_token.split('.')[1], 'base64url').toString()) as Claims;
  if (!['https://accounts.google.com', 'accounts.google.com'].includes(c.iss) || c.aud !== process.env.GOOGLE_CLIENT_ID || c.exp * 1000 < Date.now() || c.nonce !== s.nonce || !c.sub || !c.email_verified) throw new Stop(400, 'google', 'Google did not finish the sign in.');
  const f = s.form;
  return tx(async t => {
    const [known] = await t<{ player_id: string }>('select player_id from people where google_id = $1', [c.sub]);
    if (known) { await t('update people set email = $2, real_name = $3 where google_id = $1', [c.sub, c.email, c.name ?? null]); return { id: known.player_id, next: f.next }; }
    if (f.mode === 'in') throw new Stop(404, 'unknown', 'We do not know that Google account yet. Sign up first.');
    let id: string | null = null;
    if (f.mode === 'keep') {
      if (a.me?.kind !== 'guest') throw new Stop(400, 'keep', 'There is no guest ghost to keep.');
      id = a.me.id; await t("update players set kind = 'google' where id = $1", [id]);
    } else id = await make(t, 'google', f.name, f.look);
    if (!id) throw new Stop(409, 'taken', 'Somebody already wears that name. Try another one.');
    await t('insert into people (player_id, google_id, email, real_name) values ($1, $2, $3, $4)', [id, c.sub, c.email, c.name ?? null]);
    return { id, next: f.next };
  });
}

// Only while developing, and only on this computer: a way into the owner's page before Google is set up.
export async function homeOwner(q: Q) {
  const [had] = await q<{ player_id: string }>('select player_id from people where email = $1', [HOME_OWNER]);
  if (had) return had.player_id;
  const look = '1-1-1-1-0-9', id = (await make(q, 'google', 'Night Watch', look)) ?? (await make(q, 'google', `Watch ${randomInt(1000, 9999)}`, look))!;
  await q('insert into people (player_id, google_id, email, real_name) values ($1, $2, $3, $4)', [id, 'this computer', HOME_OWNER, 'You, on this computer']);
  return id;
}
