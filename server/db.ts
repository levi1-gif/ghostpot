import { STEPS } from './schema.ts';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- rows are whatever the query says they are
export type Row = Record<string, any>;
export type Q = <T = Row>(sql: string, args?: unknown[]) => Promise<T[]>;
export type Db = { q: Q; tx: <T>(work: (q: Q) => Promise<T>) => Promise<T>; close: () => Promise<void> };

// With DATABASE_URL set (Neon, or any Postgres) it uses that. Without it, on your own computer, it keeps a small Postgres in the .data folder.
async function open(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { default: pg } = await import('pg');
    pg.types.setTypeParser(20, Number);   // counts and amounts arrive as numbers. Both stay far below the largest safe one
    const pool = new pg.Pool({ connectionString: url, max: 5 });
    pool.on('error', e => console.error('database connection dropped', e.message));
    const ask = (c: { query: (s: string, a?: unknown[]) => Promise<{ rows: unknown[] }> }): Q => async (s, a) => (await c.query(s, a)).rows as never;
    const tx: Db['tx'] = async work => {
      for (let go = 1; ; go++) {
        const c = await pool.connect();
        try { await c.query('begin'); const out = await work(ask(c)); await c.query('commit'); return out; }
        catch (e) {
          await c.query('rollback').catch(() => {});
          // two people touching the same rows at once: the database stops one of them, and it simply goes again
          if (go < 4 && ['40P01', '40001'].includes((e as { code?: string }).code ?? '')) continue;
          throw e;
        } finally { c.release(); }
      }
    };
    return { q: ask(pool), tx, close: () => pool.end() };
  }
  if (process.env.NODE_ENV === 'production') throw new Error('DATABASE_URL is not set');
  const { PGlite } = await import('@electric-sql/pglite');
  const where = process.env.PGLITE_DIR ?? '.data/pg';
  if (where !== 'memory') (await import('node:fs')).mkdirSync(where, { recursive: true });
  const lite = where === 'memory' ? new PGlite() : new PGlite(where);
  await lite.waitReady;
  const ask = (c: { query: (s: string, a?: unknown[]) => Promise<{ rows: unknown[] }> }): Q => async (s, a) => (await c.query(s, a)).rows as never;
  return { q: ask(lite as never), tx: work => lite.transaction(t => work(ask(t as never))) as never, close: () => lite.close() };
}

async function ready() {
  const d = await open();
  await d.q('create table if not exists steps (n int primary key, at timestamptz not null default now())');
  const done = (await d.q<{ n: number }>('select count(*)::int as n from steps'))[0].n;
  if (done < STEPS.length) await d.tx(async q => {
    await q('lock table steps in access exclusive mode');   // two servers starting together: one does the work, the other waits and finds it done
    const at = (await q<{ n: number }>('select count(*)::int as n from steps'))[0].n;
    for (let i = at; i < STEPS.length; i++) { for (const s of split(STEPS[i])) await q(s); await q('insert into steps (n) values ($1)', [i]); }
  });
  await (await import('./practice.ts')).seed(d);
  return d;
}

// one statement at a time, leaving the $$ bodies of functions whole
const split = (sql: string) => sql.replace(/^--.*$/gm, '').split(/;\s*\n(?=(?:[^$]*\$\$[^$]*\$\$)*[^$]*$)/).map(s => s.trim().replace(/;$/, '')).filter(Boolean);

// kept on globalThis so a save during development does not open the database twice
const held = globalThis as { ghostpotDb?: Promise<Db> };
export const db = () => held.ghostpotDb ??= ready().catch(e => { held.ghostpotDb = undefined; throw e; });
export const shut = async () => { const d = await held.ghostpotDb; held.ghostpotDb = undefined; await d?.close(); };
