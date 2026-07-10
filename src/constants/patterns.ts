/** Built-in one-bar drum patterns as [laneIndex, step] pairs (lanes: 0 Kick, 1 Snare, 2 Clap, 3 HatC, 4 HatO, 5 Perc). */
export interface DrumPattern {
  id: string;
  name: string;
  hits: [number, number][];
}

const hatsEvery = (n: number) => Array.from({ length: 16 / n }, (_, i) => [3, i * n] as [number, number]);

export const DRUM_PATTERNS: DrumPattern[] = [
  {
    id: 'four-floor',
    name: 'Four on the Floor',
    hits: [[0, 0], [0, 4], [0, 8], [0, 12], [2, 4], [2, 12], ...hatsEvery(2)]
  },
  {
    id: 'house',
    name: 'Classic House',
    hits: [[0, 0], [0, 4], [0, 8], [0, 12], [2, 4], [2, 12], [4, 2], [4, 6], [4, 10], [4, 14]]
  },
  {
    id: 'boom-bap',
    name: 'Boom Bap',
    hits: [[0, 0], [0, 7], [0, 10], [1, 4], [1, 12], ...hatsEvery(2)]
  },
  {
    id: 'trap',
    name: 'Trap (half-time)',
    hits: [[0, 0], [0, 6], [0, 10], [1, 8], ...hatsEvery(2), [3, 7], [3, 15]]
  },
  {
    id: 'rock',
    name: 'Basic Rock',
    hits: [[0, 0], [0, 8], [1, 4], [1, 12], ...hatsEvery(2)]
  },
  {
    id: 'dembow',
    name: 'Dembow / Reggaeton',
    hits: [[0, 0], [0, 4], [0, 8], [0, 12], [1, 3], [1, 6], [1, 11], [1, 14], ...hatsEvery(4)]
  }
];

/** Chord progressions as scale degrees, one chord per bar. */
export interface Progression {
  id: string;
  name: string;
  degrees: number[];
}

export const PROGRESSIONS: Progression[] = [
  { id: 'pop', name: 'Pop (I–V–vi–IV)', degrees: [1, 5, 6, 4] },
  { id: 'emotional', name: 'Emotional (vi–IV–I–V)', degrees: [6, 4, 1, 5] },
  { id: 'jazzish', name: 'Jazzy (ii–V–I–I)', degrees: [2, 5, 1, 1] },
  { id: 'fifties', name: '50s (I–vi–IV–V)', degrees: [1, 6, 4, 5] },
  { id: 'minor-epic', name: 'Epic minor (i–VI–III–VII)', degrees: [1, 6, 3, 7] }
];
