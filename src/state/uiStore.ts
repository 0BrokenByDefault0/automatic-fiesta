import { create } from 'zustand';

interface UiState {
  selectedTrackId: string | null;
  selectedBar: number;
  playing: boolean;
  showTour: boolean;
  cellW: number; // grid zoom, px per 16th step
  follow: boolean; // auto-scroll grid to playhead
  set: (partial: Partial<UiState>) => void;
}

export const useUiStore = create<UiState>((set) => ({
  selectedTrackId: null,
  selectedBar: 0,
  playing: false,
  showTour: !localStorage.getItem('gb-tour-done'),
  cellW: 30,
  follow: true,
  set: (partial) => set(partial)
}));

export const dismissTour = () => {
  localStorage.setItem('gb-tour-done', '1');
  useUiStore.getState().set({ showTour: false });
};
