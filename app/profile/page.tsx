import { redirect } from 'next/navigation';
import ToSignIn from '../../components/ToSignIn';
import { pageFor } from '../../lib/names';
import { db } from '../../server/db';
import { pass } from '../../server/http';
import { whoIs } from '../../server/players';

export const metadata = { title: 'Your profile | GhostCup', robots: { index: false } };
export const dynamic = 'force-dynamic';
// One address for everybody's own profile, so a link to it can be anywhere.
export default async function Page() {
  const who = await whoIs((await db()).q, await pass.read());
  if (who) redirect(pageFor(who.name));
  return <ToSignIn back="/profile" />;
}
