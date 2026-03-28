import type { Metadata } from 'next';
import { Providers } from './providers';
import './globals.css';

export const metadata: Metadata = {
  title: 'Lieutenant',
  description: 'Commander deck builder for Magic: The Gathering',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#0f1117] text-[#e8e6e3]">
        <header className="border-b border-white/10 px-6 py-4 flex items-center gap-3">
          <span className="text-xl font-bold tracking-tight">⚔️ Lieutenant</span>
          <nav className="ml-8 flex gap-6 text-sm text-white/60">
            <a href="/builder" className="hover:text-white transition-colors">Deck Builder</a>
            <a href="/commanders" className="hover:text-white transition-colors">Commanders</a>
          </nav>
        </header>
        <main className="px-6 py-8"><Providers>{children}</Providers></main>
      </body>
    </html>
  );
}
