export type ThemeName = 'lemonade' | 'morning';

export const THEME_LABELS: Record<ThemeName, string> = {
  lemonade: 'Pink Lemonade',
  morning: 'Morning Glory Pool'
};

/** Canvas grid colors per theme (CSS handles the DOM via data-theme tokens). */
export interface GridColors {
  row: string;
  rowAlt: string;
  barTint: string;
  lineBar: string;
  lineBeat: string;
  line: string;
  note: string;
  noteStroke: string;
  accent: string; // hot-velocity tick
  playhead: string;
  selBar: string;
}

export const GRID_COLORS: Record<ThemeName, GridColors> = {
  lemonade: {
    row: '#F9F1D0',
    rowAlt: '#F1E1B4',
    barTint: 'rgba(90,50,38,0.045)',
    lineBar: '#5A3226',
    lineBeat: '#D9BC88',
    line: '#E8D4A6',
    note: '#E08163',
    noteStroke: '#5A3226',
    accent: '#F2D65E',
    playhead: '#D14B24',
    selBar: 'rgba(209,75,36,0.09)'
  },
  morning: {
    row: '#16363F',
    rowAlt: '#102B33',
    barTint: 'rgba(237,235,211,0.04)',
    lineBar: '#8FBF5C',
    lineBeat: '#33606B',
    line: '#24505B',
    note: '#8FBF5C',
    noteStroke: '#0C1F24',
    accent: '#D98E2B',
    playhead: '#D98E2B',
    selBar: 'rgba(217,142,43,0.12)'
  }
};

export const initialTheme = (): ThemeName => {
  const t = localStorage.getItem('gb-theme');
  return t === 'morning' || t === 'lemonade' ? t : 'lemonade';
};

export function applyTheme(t: ThemeName) {
  document.documentElement.dataset.theme = t;
  localStorage.setItem('gb-theme', t);
}
