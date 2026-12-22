import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { LAST, LONGEST, NAME, ghostName, isGhostName, tidy } from '../lib/names.ts';
import { SITES, readName, type Link } from '../lib/links.ts';
import { fromCode } from '../lib/look.ts';
import { DAY, now } from './clock.ts';
import type { Q } from './db.ts';
import { OTHER, gameName, onWhat } from '../lib/data.ts';
import { Stop } from './stop.ts';
import { isOwnerKey, secondStep } from './two.ts';

export type Who = { id: string; kind: 'account' | 'guest' | 'practice'; name: string; look: string; owner: boolean };
export type Form = { name: string; look: string; adult: boolean; terms: boolean; email: string; password: string };
type Tx = <T>(w: (q: Q) => Promise<T>) => Promise<T>;

export const print = (s: string) => createHash('sha256').update(s).digest('base64url');
export const STAYS = 30 * DAY;
export const HOME_OWNER = 'owner@localhost';

export async function signIn(q: Q, id: string) {
  const token = randomBytes(32).toString('base64url');
  await q('insert into sessions (token, player_id, expires_at) values ($1, $2, $3)', [print(token), id, new Date(now().getTime() + STAYS)]);
  if (!randomInt(20)) await q('delete from sessions where expires_at < $1', [now()]);
  return token;
}
export const signOut = (q: Q, token: string) => q('delete from sessions where token = $1', [print(token)]);

export async function whoIs(q: Q, token: string | undefined): Promise<Who | null> {
  if (!token) return null;
  const [p] = await q<Who>('select p.id, p.kind, p.name, p.look, p.owner from sessions s join players p on p.id = s.player_id where s.token = $1 and s.expires_at > $2 and p.closed_at is null', [print(token), now()]);
  return p ?? null;
}

// Not a full filter, only enough to keep the obvious ones off the board. The owner sees everybody.
const UGLY = ['fuck', 'shit', 'nigg', 'cunt', 'rapist', 'hitler', 'nazi', 'porn', 'bitch', 'faggot', 'whore', 'slut', 'penis', 'pussy', 'ashawo', 'olosho'], OURS = ['ghostcup', 'ghostpot', 'admin', 'referee', 'official', 'practice'];
const flat = (n: string) => n.toLowerCase().replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/[^\p{L}]/gu, '');
export function goodName(raw: unknown, what = 'ghost') {
  const n = tidy(String(raw ?? ''));
  if (!NAME.test(n)) throw new Stop(400, 'name', `Your ${what} name needs 3 to 16 letters or numbers.`);
  if ([...UGLY, ...OURS].some(w => flat(n).includes(w))) throw new Stop(400, 'name', `Please pick another ${what} name.`);
  return n;
}
// The name of a game that is not on our list. null for one that is
export function goodGame(game: number, raw: unknown) {
  if (game !== OTHER) return null;
  const n = tidy(String(raw ?? ''));
  if (!/^[\p{L}\p{N}][\p{L}\p{N} .:&'+!-]{1,29}$/u.test(n) || /\.\p{L}{2,}/u.test(n)) throw new Stop(400, 'game', 'Write the name of the game, with 2 to 30 letters or numbers.');
  if (UGLY.some(w => flat(n).includes(w))) throw new Stop(400, 'game', 'We cannot show that name to other players.');
  return n;
}
export const goodLook = (raw: unknown) => { const s = String(raw ?? ''); if (!fromCode(s)) throw new Stop(400, 'look', 'That ghost has a part we do not know.'); return s; };
const allowed = (f: { adult?: boolean; terms?: boolean }) => {
  if (f.adult !== true) throw new Stop(400, 'adult', 'You must be 18 or older to play.');
  if (f.terms !== true) throw new Stop(400, 'terms', 'Please agree to the terms first.');
};
const taken = () => new Stop(409, 'taken', 'Somebody already wears that name. Try another one.');

async function make(q: Q, kind: 'account' | 'guest', name: string, look: string) {
  const [p] = await q<{ id: string }>('insert into players (kind, name, look, adult_at, terms_at, created_at) values ($1, $2, $3, $4, $4, $4) on conflict (lower(name)) do nothing returning id', [kind, name, look, now()]);
  return p?.id ?? null;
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

// ---- Accounts: an email and a password ----
// Passwords and recovery codes are scrambled with scrypt before they are kept, so nobody who reads the database can use them.
const COST = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const stretch = (s: string, salt: Buffer) => new Promise<Buffer>((ok, no) => scrypt(s.normalize('NFKC'), salt, 32, COST, (e, k) => (e ? no(e) : ok(k))));
async function scramble(s: string) { const salt = randomBytes(16); return `${salt.toString('base64url')}.${(await stretch(s, salt)).toString('base64url')}`; }
async function matches(s: string, kept: string | null | undefined) {
  // an email nobody has takes just as long to refuse as a wrong password
  const [salt, key] = (kept ?? `${'A'.repeat(22)}.${'A'.repeat(43)}`).split('.');
  return timingSafeEqual(await stretch(s, Buffer.from(salt, 'base64url')), Buffer.from(key, 'base64url')) && !!kept;
}
export function goodEmail(raw: unknown) {
  const e = String(raw ?? '').trim().toLowerCase();
  if (e.length > 254 || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>".]{2,}$/.test(e)) throw new Stop(400, 'email', 'That email does not look right. Check it and try again.');
  return e;
}
// the words people reach for first. Numbers and signs stuck to either end do not make them any harder to guess
const OBVIOUS = new Set(`password passw passwor qwerty qwertyuiop qwert asdfgh asdfghjkl zxcvbnm abc abcd abcde abcdef abcdefg abcdefgh letmein welcome admin administrator login secret changeme iloveyou iloveu loveme lovely monkey dragon master
  princess sunshine shadow superman batman spiderman pokemon minecraft fortnite gamer gaming player football efootball soccer freefire callofduty codmobile mortalkombat playstation ghost ghostcup ghostpot chelsea arsenal manchester manutd liverpool barcelona
  realmadrid ronaldo messi naija nigeria lagos abuja jesus jesuschrist jesusislord godisgood godislove blessing blessed favour emmanuel samuel michael daniel david victor joshua money family mother father baby babygirl`.split(/\s+/));
export function goodPassword(raw: unknown, email = '', name = '') {
  const p = String(raw ?? ''), low = p.toLowerCase(), word = low.replace(/^[^a-z]+|[^a-z]+$/g, '').replace(/@/g, 'a').replace(/0/g, 'o').replace(/\$/g, 's').replace(/[^a-z]/g, '');
  if (p.length < 8 || p.length > 200) throw new Stop(400, 'password', 'Your password needs at least 8 characters.');
  const same = (s: string) => s.length > 3 && (low === s || (p.length < 14 && word === s.replace(/[^a-z]/g, '') && word.length > 3));
  // a common word, one key held down, only numbers (a phone number, a birthday), your own name or your own email
  if ((p.length < 14 && OBVIOUS.has(word)) || /^(.)\1+$/.test(p) || (p.length < 16 && /^[\d\s.+-]+$/.test(p)) || same(email) || same(email.split('@')[0]) || same(name.toLowerCase())) throw new Stop(400, 'password', 'That password is too easy to guess. Try a longer one.');
  return p;
}
// GhostCup sends no emails, so this code is the way back in for somebody who forgets their password.
const SAFE = 'ABCDEFGHJKMNPQRTUVWXY346789';
const newRecovery = () => Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => SAFE[randomInt(SAFE.length)]).join('')).join('-');
const plainCode = (raw: unknown) => String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 40);

async function attach(q: Q, id: string, email: string, password: string, recovery: string) {
  const [p] = await q('insert into people (player_id, email, password, recovery) values ($1, $2, $3, $4) on conflict (lower(email)) do nothing returning player_id', [id, email, password, recovery]);
  if (!p) throw new Stop(409, 'known', 'That email already has an account. Sign in instead.');
}
export async function signUp(tx: Tx, f: Partial<Form>) {
  allowed(f); const name = goodName(f.name), look = goodLook(f.look), email = goodEmail(f.email), recovery = newRecovery(), [pass, code] = await Promise.all([scramble(goodPassword(f.password, email, name)), scramble(plainCode(recovery))]);
  return tx(async q => { const id = await make(q, 'account', name, look); if (!id) throw taken(); await attach(q, id, email, pass, code); return { recovery, token: await signIn(q, id) }; });
}
// A guest becomes an account with the same ghost, coins and record
export async function keepGhost(tx: Tx, me: Who, f: Partial<Form>) {
  if (me.kind !== 'guest') throw new Stop(400, 'keep', 'This ghost already has an account.');
  const email = goodEmail(f.email), recovery = newRecovery(), [pass, code] = await Promise.all([scramble(goodPassword(f.password, email, me.name)), scramble(plainCode(recovery))]);
  return tx(async q => { await attach(q, me.id, email, pass, code); await q("update players set kind = 'account' where id = $1", [me.id]); return { recovery }; });
}
const known = async (q: Q, email: string) => (await q<{ player_id: string; password: string | null; recovery: string | null; closed_at: Date | null; closed_until: Date | null; two: string | null }>('select e.player_id, e.password, e.recovery, e.two, p.closed_at, p.closed_until from people e join players p on p.id = e.player_id where lower(e.email) = $1', [email]))[0];
const shutOut = (until: Date | null) => new Stop(403, 'shut', until ? `This account is suspended until ${until.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })}.` : 'This account is banned.');
// Suspended accounts whose time is up open again
export const lift = (q: Q) => q('update players set closed_at = null, closed_until = null where closed_until <= $1', [now()]);
// An account with 2-step sign-in on needs the code from its phone as well (otp), or for the owner, the owner's key
export async function logIn(q: Q, f: Partial<Form> & { otp?: unknown; key?: unknown }) {
  await lift(q);
  const p = await known(q, goodEmail(f.email));
  if (!(await matches(String(f.password ?? '').slice(0, 200), p?.password))) throw new Stop(401, 'wrong', 'That email and password do not go together. Check both and try again.');
  if (p.closed_at) throw shutOut(p.closed_until);
  if (p.two) await secondStep(q, p.player_id, p.two, f);
  return signIn(q, p.player_id);
}
// Forgot the password: the recovery code lets them set a new one. It signs out everywhere else and gives a new code.
export async function recover(tx: Tx, q: Q, f: { email?: unknown; code?: unknown; password?: unknown; otp?: unknown; key?: unknown }) {
  await lift(q);
  const email = goodEmail(f.email), p = await known(q, email), password = goodPassword(f.password, email);
  if (!(await matches(plainCode(f.code), p?.recovery))) throw new Stop(401, 'wrong', 'That email and recovery code do not go together. Check both and try again.');
  if (p.closed_at) throw shutOut(p.closed_until);
  if (p.two) await secondStep(q, p.player_id, p.two, f);   // the recovery code alone does not get past 2-step sign-in
  const recovery = newRecovery(), [pass, code] = await Promise.all([scramble(password), scramble(plainCode(recovery))]);
  return tx(async t => {
    const [done] = await t('update people set password = $2, recovery = $3 where player_id = $1 and recovery = $4 returning player_id', [p.player_id, pass, code, p.recovery]);   // a code works once
    if (!done) throw new Stop(409, 'wrong', 'That recovery code has already been used.');
    await t('delete from sessions where player_id = $1', [p.player_id]); return { recovery, token: await signIn(t, p.player_id) };
  });
}

// A new password for somebody who is signed in. They type the old one first, and every other phone and computer is signed out
export async function newPassword(tx: Tx, q: Q, me: Who, token: string, f: { old?: unknown; password?: unknown }) {
  const [p] = await q<{ email: string; password: string | null }>('select email, password from people where player_id = $1', [me.id]);
  if (!p) throw new Stop(403, 'guest', 'A guest has no password.');
  if (!(await matches(String(f.old ?? '').slice(0, 200), p.password))) throw new Stop(401, 'wrong', 'That is not your password now. Check it and try again.');
  const pass = await scramble(goodPassword(f.password, p.email.toLowerCase(), me.name));
  await tx(async t => { await t('update people set password = $2 where player_id = $1', [me.id, pass]); await t('delete from sessions where player_id = $1 and token <> $2', [me.id, print(token)]); });
}
// This browser was used for this account. Guests are left out: anybody may try GhostCup first and make an account later
export const usedIn = (q: Q, mark: string, token: string) => q("insert into browsers (mark, player_id, at) select $1, p.id, $3 from sessions s join players p on p.id = s.player_id where s.token = $2 and p.kind = 'account' on conflict (mark, player_id) do update set at = excluded.at", [print(mark), print(token), now()]);

// ---- In-game names ----
// How the player you are drawn against finds you in one game. Only that player sees it, and only while the match is on.
// on: what it is for, a place in DEVICES, because somebody can have one name on their phone and another on their console
export async function tagFor(q: Q, me: string, game: number, raw?: unknown, on = 0) {
  const t = tidy(String(raw ?? ''));
  if (t) {
    if (!/^[^\p{C}<>]{2,40}$/u.test(t) || /:\/\/|www\.|@\S+\.\S/i.test(t)) throw new Stop(400, 'tag', 'An in-game name has 2 to 40 letters or numbers, with no links or emails.');
    if (UGLY.some(w => flat(t).includes(w))) throw new Stop(400, 'tag', 'We cannot show that name to other players.');
    await q(`insert into tags (player_id, game, tag, at, device) values ($1, $2, $3, $4, $5) on conflict (player_id, game) do update set tag = excluded.tag, at = excluded.at,
      device = case when excluded.device > 0 then excluded.device when tags.tag = excluded.tag then tags.device else 0 end`, [me, game, t, now(), on]);
    return;
  }
  const [had] = await q<{ device: number }>('select device from tags where player_id = $1 and game = $2', [me, game]), name = game === OTHER ? 'in-game' : gameName(game);
  if (!had) throw new Stop(400, 'tag', `Add your ${name} name first, so the other player can find you.`);
  if (on && had.device !== on) throw new Stop(400, 'tag', `This one is played${onWhat(on)}. Add the ${name} name you use there.`);
}
// Changing the name of a game you are in the middle of. It stays for the same device
export async function retag(q: Q, me: string, game: number, raw: unknown) {
  const [had] = await q<{ device: number }>('select device from tags where player_id = $1 and game = $2', [me, game]); await tagFor(q, me, game, raw, had?.device);
}
export async function tagsOf(q: Q, me: string) {
  const all = await q<{ game: number; tag: string; device: number }>('select game, tag, device from tags where player_id = $1', [me]);
  return { tags: Object.fromEntries(all.map(r => [r.game, r.tag])) as Record<number, string>, tagOn: Object.fromEntries(all.map(r => [r.game, r.device])) as Record<number, number> };
}

// ---- Being known ----
// The mask stays on unless the player adds one of these to their page themselves. Guests cannot: one who loses their browser could never take it down again.
export const linksOf = async (q: Q, id: string) => { const all = await q<Link>('select site, name from links where player_id = $1', [id]); return SITES.flatMap(s => all.filter(l => l.site === s.id)); };
export async function showLinks(q: Q, me: Who, f: Record<string, unknown>) {
  if (me.kind !== 'account') throw new Stop(403, 'guest', 'Make an account first. Then you can show people where to find you.');
  for (const s of SITES) {
    const raw = tidy(String(f[s.id] ?? '')), name = raw && readName(s.id, raw);
    if (raw && !name) throw new Stop(400, s.id, `That does not look like a ${s.name} name. Type it like @yourname.`);
    if (name && UGLY.some(w => flat(name).includes(w))) throw new Stop(400, s.id, 'We cannot show that name to other players.');
    if (name) await q('insert into links as l (player_id, site, name, at) values ($1, $2, $3, $4) on conflict (player_id, site) do update set name = excluded.name, at = excluded.at where l.name <> excluded.name', [me.id, s.id, name, now()]);
    else await q('delete from links where player_id = $1 and site = $2', [me.id, s.id]);
  }
  return linksOf(q, me.id);
}
export const dropLinks = async (q: Q, id: string) => { await q('delete from links where player_id = $1', [id]); };

// ---- The owner ----
// Whoever runs GhostCup signs up like everybody else, then types the owner's key once. Only its fingerprint is here, so reading this file opens nothing.
// Running your own copy? Make a key with docs/going-online.md and put its fingerprint in OWNER_KEY_PRINT.
export async function claimOwner(q: Q, me: Who, key: unknown) {
  if (me.kind !== 'account') throw new Stop(403, 'guest', 'Make an account first. A guest ghost can be lost with this browser.');
  if (!isOwnerKey(key)) throw new Stop(403, 'key', 'That is not the owner’s key.');
  await q('lock table players in share row exclusive mode');
  if ((await q('select 1 from players where owner')).length) throw new Stop(409, 'taken', 'GhostCup already has an owner, so this key no longer works.');
  await q('update players set owner = true where id = $1', [me.id]);
}
// Banning or suspending an account signs it out everywhere and keeps it out, for good or for this many days. Opening it again undoes that
export async function closeAccount(q: Q, me: Who, id: string, closed: boolean, days = 0) {
  if (id === me.id) throw new Stop(400, 'self', 'You cannot close your own account.');
  const [p] = await q("update players set closed_at = $2, closed_until = $3 where id = $1 and kind <> 'practice' returning id", [id, closed ? now() : null, closed && days ? new Date(now().getTime() + days * DAY) : null]);
  if (!p) throw new Stop(404, 'gone', 'We cannot find that player.');
  if (closed) { await q('delete from sessions where player_id = $1', [id]); await q('update matches set stream_a = case when a = $1 then null else stream_a end, stream_b = case when b = $1 then null else stream_b end where a = $1 or b = $1', [id]); }
}

// Only while developing, and only on this computer: a way into the owner's page without the key.
export async function homeOwner(q: Q) {
  const [had] = await q<{ player_id: string }>('select player_id from people where email = $1', [HOME_OWNER]);
  if (had) { await q('update players set owner = true where id = $1', [had.player_id]); return had.player_id; }
  const look = '1-1-1-1-0-9', id = (await make(q, 'account', 'Night Watch', look)) ?? (await make(q, 'account', `Watch ${randomInt(1000, 9999)}`, look))!;
  await q('insert into people (player_id, email) values ($1, $2)', [id, HOME_OWNER]); await q('update players set owner = true where id = $1', [id]);
  return id;
}
