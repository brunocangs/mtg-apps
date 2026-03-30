'use client';

import { useEffect } from 'react';
import { useCommanderSearch } from '@/hooks/useCommanderSearch';
import { useDeckStore } from '@/stores/deck-store';
import { DeckList } from './DeckList';
import { CardSearchPanel } from './CardSearchPanel';
import { RecommendationsPanel } from './RecommendationsPanel';

export function BuilderShell({ initialCommanderName }: { initialCommanderName: string }) {
  const { data, isError: commanderError } = useCommanderSearch(initialCommanderName);
  const commander = useDeckStore((s) => s.commander);
  const setCommander = useDeckStore((s) => s.setCommander);

  useEffect(() => {
    if (data?.data[0] && !commander) {
      const card = data.data[0];
      setCommander({ card, colorIdentity: card.color_identity });
    }
  }, [data, commander, setCommander]);

  return (
    <div className="max-w-7xl mx-auto">
      <div className="grid grid-cols-[280px_1fr_340px] gap-6 h-[calc(100vh-12rem)]">
        {/* Left: Card Search */}
        <aside className="bg-white/5 rounded-xl p-4 overflow-y-auto">
          <h2 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4">
            Card Search
          </h2>
          <CardSearchPanel />
        </aside>

        {/* Center: Deck List */}
        <section className="bg-white/5 rounded-xl p-4 overflow-y-auto">
          {commander ? (
            <DeckList commander={commander} />
          ) : (
            <>
              <h2 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4">
                Deck (0/99)
              </h2>
              <p className="text-sm">
                {commanderError
                  ? <span className="text-red-400/80">Could not load commander. Check your connection and try again.</span>
                  : <span className="text-white/30">{initialCommanderName ? 'Loading commander…' : 'Select a commander to get started.'}</span>
                }
              </p>
            </>
          )}
        </section>

        {/* Right: Recommendations */}
        <aside className="bg-white/5 rounded-xl p-4 overflow-y-auto">
          <h2 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4">
            Recommendations
          </h2>
          {commander ? (
            <RecommendationsPanel commander={commander} />
          ) : (
            <p className="text-white/30 text-sm">Synergy suggestions will appear here.</p>
          )}
        </aside>
      </div>
    </div>
  );
}
