import { create } from 'zustand';

interface AppState {
  highlightedMessageId: string | null;
  setHighlightedMessageId: (id: string | null) => void;
}

export const useAppStore = create<AppState>((set) => ({
  highlightedMessageId: null,
  setHighlightedMessageId: (id) => set({ highlightedMessageId: id }),
}));
