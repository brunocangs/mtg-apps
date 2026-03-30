'use client';

import { useState } from 'react';
import type { ScryfallCard } from '@mtg-apps/types';
import { useCardSearch } from '@/hooks/useCardSearch';
import { useDeckStore } from '@/stores/deck-store';
import { CardSearchResult } from './CardSearchResult';
import { CardDetailDialog } from './CardDetailDialog';

export function CardSearchPanel() {
  const [query, setQuery] = useState('');
  const [selectedCard, setSelectedCard] = useState<ScryfallCard | null>(null);
  const { data, isLoading, isError, debouncedQuery } = useCardSearch(query);
  const addCard = useDeckStore((s) => s.addCard);

  return (
    <div>
      <input
        className="w-full bg-white/10 rounded-lg px-3 py-2 text-sm placeholder:text-white/30 focus:outline-none focus:ring-1 focus:ring-white/30 mb-3"
        placeholder="Search cards…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {isLoading && debouncedQuery.length >= 2 && (
        <p className="text-white/30 text-xs px-2 mb-2">Searching…</p>
      )}

      {isError && (
        <p className="text-red-400/80 text-xs px-2 mb-2">Search unavailable. Try again shortly.</p>
      )}

      {!isLoading && !isError && data?.data.length === 0 && debouncedQuery.length >= 2 && (
        <p className="text-white/30 text-xs px-2">No results for &ldquo;{debouncedQuery}&rdquo;</p>
      )}

      <ul>
        {data?.data.map((card) => (
          <li key={card.id}>
            <CardSearchResult
              card={card}
              onAdd={() => addCard(card)}
              onView={() => setSelectedCard(card)}
            />
          </li>
        ))}
      </ul>

      {selectedCard && (
        <CardDetailDialog
          card={selectedCard}
          onAdd={() => { addCard(selectedCard); setSelectedCard(null); }}
          onClose={() => setSelectedCard(null)}
        />
      )}
    </div>
  );
}
