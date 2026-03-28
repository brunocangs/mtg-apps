import { create } from 'zustand';

interface DeckState {
  commanderName: string | null;
  setCommanderName: (name: string) => void;
}

export const useDeckStore = create<DeckState>((set) => ({
  commanderName: null,
  setCommanderName: (commanderName) => set({ commanderName }),
}));
