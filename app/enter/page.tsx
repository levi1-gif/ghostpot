import Enter from '../../components/Enter';
import { canAir } from '../../server/air.ts';

export const metadata = { title: 'Sign up or sign in | GhostCup' };
export default function Page() { return <Enter air={canAir()} />; }
