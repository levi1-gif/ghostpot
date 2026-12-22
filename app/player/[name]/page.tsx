import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import Player from '../../../components/Player';
import { nameIn, pageFor } from '../../../lib/names';
import { db } from '../../../server/db';
import { playerPage } from '../../../server/views';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ name: string }> };
const find = cache(async (part: string) => { const name = nameIn(part); return name ? playerPage((await db()).q, name) : null; });

// Search engines may only keep the page of a player who chose to be known.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const v = await find((await params).name); if (!v) return { title: 'Nobody here yet | GhostCup', robots: { index: false } };
  return { title: `${v.name} | GhostCup`, description: `${v.name} plays on GhostCup. ${v.won + v.drawn + v.lost} matches: ${v.won} won, ${v.drawn} drawn, ${v.lost} lost.`, robots: { index: v.links.length > 0 }, alternates: { canonical: pageFor(v.name) } };
}
export default async function Page({ params }: Props) {
  const v = await find((await params).name); if (!v) notFound();
  return <Player key={v.name} v={v} />;
}
