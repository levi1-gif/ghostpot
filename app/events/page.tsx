import Events from '../../components/Events';

export const metadata = { title: 'Events and prizes | GhostCup', description: 'Every event and evening cup coming up on GhostCup, when it starts and what the winner gets. Look around without signing in.', alternates: { canonical: '/events' } };
export default function Page() { return <Events />; }
