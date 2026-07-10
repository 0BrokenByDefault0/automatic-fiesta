import { create } from 'zustand';

interface UiState {
  selectedTrackId: string | null;
  selectedBar: number;
  playing: boolean;
  showTour: boolean;
  set: (partial: Partial<UiState>) => void;
}

export const useUiStore = create<UiState>((set) => ({
  selectedTrackId: null,
  selectedBar: 0,
  playing: false,
  showTour: !localStorage.getItem('gb-tour-done'),
  set: (partial) => set(partial)
}));

export const dismissTour = () => {
  localStorage.setItem('gb-tour-done', '1');
  useUiStore.getState().set({ showTour: false });
};
