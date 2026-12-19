import type { Metadata, Viewport } from 'next';
import { Archivo } from 'next/font/google';
import Frame from '../components/Frame';
import Rail from '../components/Rail';
import Travel from '../components/Travel';
import './globals.css';
import './sections.css';
import './app.css';

const archivo = Archivo({ subsets: ['latin', 'latin-ext'], axes: ['wdth'], variable: '--font', display: 'swap' });

export const metadata: Metadata = { title: 'GhostPot | Free 1v1 gaming cups you can play, stream and watch', description: 'Free 1v1 cups for eFootball, EA FC, Mortal Kombat, COD Mobile and Free Fire. Play behind a ghost mask on your own phone or console, stream your match, or watch other people play.' };
export const viewport: Viewport = { themeColor: '#876f7c', width: 'device-width', initialScale: 1 };

export default function Layout({ children }: { children: React.ReactNode }) {
  // browser extensions add their own tags to body before React starts, so React is told to leave body's own tags alone
  return <html lang="en" className={archivo.variable}><body suppressHydrationWarning><Frame />{children}<Rail /><Travel /></body></html>;
}
