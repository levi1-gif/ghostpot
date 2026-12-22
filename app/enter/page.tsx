import Enter from '../../components/Enter';
import { canAir } from '../../server/air.ts';

export const metadata = { title: 'Sign up or sign in | GhostCup', description: 'Sign up or sign in to GhostCup with your email and a password. You must be 18 or older to play.', alternates: { canonical: '/enter' } };
export default function Page() { return <Enter air={canAir()} />; }
