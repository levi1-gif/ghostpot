import type { Metadata, Viewport } from 'next';
import { Archivo } from 'next/font/google';
import Frame from '../components/Frame';
import Rail from '../components/Rail';
import Travel from '../components/Travel';
import './globals.css';
import './sections.css';
import './app.css';

const archivo = Archivo({ subsets: ['latin', 'latin-ext'], axes: ['wdth'], variable: '--font', display: 'swap' });

export const metadata: Metadata = { title: 'GhostPot | Competitive esports you can play, stream and watch', description: 'Free esports cups and team matches for eFootball, EA FC, Mortal Kombat, COD Mobile, Free Fire and any game you like. Play 1v1 or bring a team, stream your match, or watch other people play, all behind a ghost mask.' };
export const viewport: Viewport = { themeColor: '#876f7c', width: 'device-width', initialScale: 1 };

export default function Layout({ children }: { children: React.ReactNode }) {
  // browser extensions add their own tags to body before React starts, so React is told to leave body's own tags alone
  return <html lang="en" className={archivo.variable}><body suppressHydrationWarning><Frame />{children}<Rail /><Travel /></body></html>;
}
