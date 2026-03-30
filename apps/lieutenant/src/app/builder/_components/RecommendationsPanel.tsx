'use client';

import { useState } from 'react';
import type { CardRecommendation, Commander, RecommendationReason } from '@mtg-apps/types';
import { useDeckStore } from '@/stores/deck-store';
import { useRecommendations } from '@/hooks/useRecommendations';
import { useDebounce } from '@/hooks/useDebounce';
import { RecommendationCard } from './RecommendationCard';
import { CardDetailDialog } from './CardDetailDialog';

type SectionKey = RecommendationReason | 'popular';

const SECTIONS: { key: SectionKey; label: string; subtitle?: string }[] = [
  { key: 'synergy', label: 'Synergy' },
  { key: 'draw', label: 'Card Draw' },
  { key: 'ramp', label: 'Ramp' },
  { key: 'removal', label: 'Removal' },
  { key: 'value_engine', label: 'Value Engine' },
  { key: 'protection', label: 'Protection' },
  { key: 'combo', label: 'Combo Pieces' },
  { key: 'staple', label: 'Staples' },
  { key: 'popular', label: 'Popular Picks', subtitle: 'Ranked by EDHREC popularity' },
];

function groupRecommendations(
  recs: CardRecommendation[],
): Record<SectionKey, CardRecommendation[]> {
  const groups = Object.fromEntries(
    SECTIONS.map((s) => [s.key, [] as CardRecommendation[]]),
  ) as Record<SectionKey, CardRecommendation[]>;

  for (const rec of recs) {
    const primary = rec.reasons[0] as SectionKey | undefined;
    if (primary && primary in groups) {
      groups[primary].push(rec);
    } else {
      groups.popular.push(rec);
    }
  }
  return groups;
}

export function RecommendationsPanel({ commander }: { commander: Commander }) {
  const [strategy, setStrategy] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<Set<SectionKey>>(new Set());
  const [selectedCard, setSelectedCard] = useState<CardRecommendation | null>(null);

  const debouncedStrategy = useDebounce(strategy, 600);
  const cards = useDeckStore((s) => s.cards);
  const addCard = useDeckStore((s) => s.addCard);

  const currentCardIds = cards.map((dc) => dc.card.id);

  const { data, isLoading, isError } = useRecommendations({
    commanderId: commander.card.id,
    currentCardIds,
    colorIdentity: commander.colorIdentity,
    strategy: debouncedStrategy || undefined,
  });

  const groups = data ? groupRecommendations(data) : null;

  function toggleSection(key: SectionKey) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }

  return (
    <div>
      {/* Compact header row: count + filter toggle */}
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs text-white/30">
          {data ? `${data.length} suggestions` : ''}
        </span>
        <button
          onClick={() => setFilterOpen((o) => !o)}
          className={`text-xs px-2 py-1 rounded-md transition-colors ${
            filterOpen
              ? 'bg-white/15 text-white/80'
              : 'bg-white/5 text-white/40 hover:bg-white/10 hover:text-white/60'
          }`}
          aria-label="Toggle strategy filter"
        >
          ⚙ Filter
        </button>
      </div>

      {filterOpen && (
        <input
          className="w-full bg-white/10 rounded-lg px-3 py-2 text-sm placeholder:text-white/30 focus:outline-none focus:ring-1 focus:ring-white/30 mb-3"
          placeholder="Filter by strategy…"
          value={strategy}
          onChange={(e) => setStrategy(e.target.value)}
          autoFocus
        />
      )}

      {isLoading && (
        <p className="text-white/30 text-xs px-2 mb-2">Calculating suggestions…</p>
      )}

      {isError && (
        <p className="text-red-400/70 text-xs px-2 mb-2">Failed to load recommendations.</p>
      )}

      {!isLoading && !isError && data?.length === 0 && (
        <p className="text-white/30 text-xs px-2">No recommendations found.</p>
      )}

      {groups &&
        SECTIONS.map(({ key, label, subtitle }) => {
          const items = groups[key];
          if (items.length === 0) return null;
          const isCollapsed = collapsed.has(key);

          return (
            <div key={key} className="mb-4">
              <button
                className="w-full flex items-center gap-1.5 mb-1.5 group text-left"
                onClick={() => toggleSection(key)}
                aria-expanded={!isCollapsed}
              >
                <span
                  className="text-[9px] text-white/30 transition-transform duration-150 select-none"
                  style={{ display: 'inline-block', transform: isCollapsed ? 'rotate(-90deg)' : 'rotate(0deg)' }}
                >
                  ▾
                </span>
                <span className="text-xs font-semibold text-white/50 uppercase tracking-wider group-hover:text-white/70 transition-colors">
                  {label}
                </span>
                <span className="text-[10px] text-white/25">({items.length})</span>
                {subtitle && !isCollapsed && (
                  <span className="text-[10px] text-white/25 ml-auto normal-case font-normal tracking-normal">
                    {subtitle}
                  </span>
                )}
              </button>

              {!isCollapsed && (
                <ul>
                  {items.map((rec) => (
                    <li key={rec.card.id}>
                      <RecommendationCard
                        recommendation={rec}
                        onAdd={() => addCard(rec.card)}
                        onView={() => setSelectedCard(rec)}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}

      {selectedCard && (
        <CardDetailDialog
          card={selectedCard.card}
          recommendation={{ score: selectedCard.score, reasons: selectedCard.reasons }}
          onAdd={() => {
            addCard(selectedCard.card);
            setSelectedCard(null);
          }}
          onClose={() => setSelectedCard(null)}
        />
      )}
    </div>
  );
}
