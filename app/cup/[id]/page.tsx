import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import Draw from '../../../components/Draw';
import { gameName, inWords } from '../../../lib/data';
import { db } from '../../../server/db';
import { pass } from '../../../server/http';
import { whoIs } from '../../../server/players';
import { Stop } from '../../../server/stop';
import { cupPage } from '../../../server/views';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ id: string }> };
const find = cache(async (id: string) => {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return null;
  const d = await db(); try { return await cupPage(d, id, await whoIs(d.q, await pass.read())); } catch (e) { if (e instanceof Stop) return null; throw e; }
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const v = await find((await params).id); if (!v) return { title: 'Nobody here yet | GhostCup', robots: { index: false } };
  const name = v.cup.event ?? `${gameName(v.cup.game, v.cup.title)} cup`;
  // an event says when it is and what it pays, right in the search result or the shared link
  return { title: `${name}: who plays who | GhostCup`, description: v.cup.event ? inWords(v.cup) : `Everybody in the ${name} on GhostCup, who plays who in every round, and who goes through.`, robots: { index: !!v.cup.event }, alternates: { canonical: `/cup/${v.cup.id}` } };
}
// One cup, for anybody to look at
export default async function Page({ params }: Props) {
  const v = await find((await params).id); if (!v) notFound();
  return <Draw key={v.cup.id} first={v} />;
}
