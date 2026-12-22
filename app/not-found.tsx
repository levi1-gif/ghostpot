import { Mask } from '../components/Eyes';

export const metadata = { title: 'Page not found | GhostCup', robots: { index: false } };

export default function Missing() {
  return (
    <>
      <main className="missing">
        <Mask finish="hacker" eye="#ff3048" className="bob" />
        <h1>Nobody here yet</h1>
        <p>This link does not lead anywhere.</p>
        <a className="cut big" href="/">Back home</a>
      </main>
    </>
  );
}
