'use client';

import type { CardCategory, Commander } from '@mtg-apps/types';
import { useDeckStore } from '@/stores/deck-store';
import { CommanderHeader } from './CommanderHeader';

const CATEGORY_ORDER: CardCategory[] = [
  'creature',
  'instant',
  'sorcery',
  'enchantment',
  'artifact',
  'planeswalker',
  'battle',
  'land',
];

const CATEGORY_LABELS: Record<CardCategory, string> = {
  commander: 'Commander',
  creature: 'Creatures',
  instant: 'Instants',
  sorcery: 'Sorceries',
  enchantment: 'Enchantments',
  artifact: 'Artifacts',
  planeswalker: 'Planeswalkers',
  land: 'Lands',
  battle: 'Battles',
};

export function DeckList({ commander }: { commander: Commander }) {
  const cards = useDeckStore((s) => s.cards);
  const removeCard = useDeckStore((s) => s.removeCard);

  const totalCount = cards.reduce((sum, dc) => sum + dc.quantity, 0);

  return (
    <>
      <h2 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-3">
        Deck ({totalCount}/99)
      </h2>
      <CommanderHeader commander={commander} />

      {cards.length === 0 && (
        <p className="text-white/30 text-sm mt-2">
          Add cards from the search panel or recommendations.
        </p>
      )}

      {CATEGORY_ORDER.map((cat) => {
        const group = cards.filter((dc) => dc.category === cat);
        if (group.length === 0) return null;

        const groupCount = group.reduce((sum, dc) => sum + dc.quantity, 0);

        return (
          <div key={cat} className="mb-4">
            <p className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-1">
              {CATEGORY_LABELS[cat]} ({groupCount})
            </p>
            <ul className="space-y-0.5">
              {group.map((dc) => (
                <li
                  key={dc.card.id}
                  className="flex items-center justify-between text-sm py-1 px-2 rounded hover:bg-white/5 group"
                >
                  {dc.quantity > 1 && (
                    <span className="text-white/40 mr-1.5 shrink-0">{dc.quantity}×</span>
                  )}
                  <span className="truncate text-white/80 flex-1">{dc.card.name}</span>
                  <button
                    onClick={() => removeCard(dc.card.id)}
                    className="text-white/20 hover:text-red opacity-0 group-hover:opacity-100 ml-2 shrink-0 transition-opacity"
                    aria-label={`Remove ${dc.card.name}`}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </>
  );
}
