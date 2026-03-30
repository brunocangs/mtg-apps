import { create } from 'zustand';
import type { Commander, DeckCard, ScryfallCard } from '@mtg-apps/types';
import { detectCategory } from '@/lib/card-utils';

// Basic lands allow multiples per Commander rules
const BASIC_LAND_NAMES = new Set([
  'Plains', 'Island', 'Swamp', 'Mountain', 'Forest', 'Wastes',
  'Snow-Covered Plains', 'Snow-Covered Island', 'Snow-Covered Swamp',
  'Snow-Covered Mountain', 'Snow-Covered Forest',
]);

interface DeckState {
  commander: Commander | null;
  cards: DeckCard[];
  setCommander: (commander: Commander) => void;
  addCard: (card: ScryfallCard) => void;
  removeCard: (cardId: string) => void;
  clearDeck: () => void;
}

export const useDeckStore = create<DeckState>((set) => ({
  commander: null,
  cards: [],

  setCommander: (commander) => set({ commander, cards: [] }),

  addCard: (card) =>
    set((state) => {
      const isBasic = BASIC_LAND_NAMES.has(card.name);
      const existing = state.cards.find((dc) => dc.card.id === card.id);

      if (existing && isBasic) {
        return {
          cards: state.cards.map((dc) =>
            dc.card.id === card.id ? { ...dc, quantity: dc.quantity + 1 } : dc
          ),
        };
      }
      if (existing) return state; // deduplicate non-basics

      return {
        cards: [
          ...state.cards,
          { card, quantity: 1, category: detectCategory(card.type_line) },
        ],
      };
    }),

  removeCard: (cardId) =>
    set((state) => ({ cards: state.cards.filter((dc) => dc.card.id !== cardId) })),

  clearDeck: () => set({ cards: [] }),
}));
