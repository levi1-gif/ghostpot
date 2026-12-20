import type { Metadata, Viewport } from 'next';
import { Archivo } from 'next/font/google';
import Frame from '../components/Frame';
import Rail from '../components/Rail';
import Travel from '../components/Travel';
import './globals.css';
import './sections.css';
import './phone.css';
import './app.css';

const archivo = Archivo({ subsets: ['latin', 'latin-ext'], axes: ['wdth'], variable: '--font', display: 'swap' });

// What a chat app or a social site shows when somebody shares a link: the page's own title and line, and the picture in app/opengraph-image.jpg.
// The address follows by itself when the site gets one of its own.
const HOME = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const metadata: Metadata = { metadataBase: new URL(HOME ? `https://${HOME}` : 'http://localhost:3000'), openGraph: { siteName: 'GhostCup', type: 'website' }, twitter: { card: 'summary_large_image' }, title: 'GhostCup | Competitive esports you can play, stream and watch', description: 'Free esports cups and team matches for eFootball, EA FC, Mortal Kombat, COD Mobile, Free Fire and any game you like. Play 1v1 or bring a team, stream your match, or watch other people play, all behind a ghost mask.' };
export const viewport: Viewport = { themeColor: '#876f7c', width: 'device-width', initialScale: 1 };

export default function Layout({ children }: { children: React.ReactNode }) {
  // browser extensions add their own tags to body before React starts, so React is told to leave body's own tags alone
  return <html lang="en" className={archivo.variable}><body suppressHydrationWarning><Frame />{children}<Rail /><Travel /></body></html>;
}
