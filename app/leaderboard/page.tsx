import Ranks from '../../components/Ranks';

export const metadata = { title: 'Leaderboard | GhostCup', description: 'The ghosts with the most wins in cup matches on GhostCup. Only matches two people really played count.', alternates: { canonical: '/leaderboard' } };
export default function Page() { return <Ranks />; }
