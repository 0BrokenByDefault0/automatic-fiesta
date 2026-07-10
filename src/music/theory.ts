import { ScaleType } from '../types';

export const KEYS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const NOTE_NAMES = KEYS;

export const pitchName = (midi: number) => `${NOTE_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];

export interface ChordSuggestion {
  name: string;
  roman: string;
  pitches: number[]; // midi
}

/** Diatonic triad on a scale degree (1-7), voiced around C4 (60). */
export function chordForDegree(key: string, scale: ScaleType, degree: number, seventh = false): ChordSuggestion {
  const scaleSemis = scale === 'major' ? MAJOR : MINOR;
  const rootSemi = KEYS.indexOf(key);
  const idx = degree - 1;
  const at = (i: number) => rootSemi + scaleSemis[i % 7] + 12 * Math.floor(i / 7);
  const semis = [at(idx), at(idx + 2), at(idx + 4), ...(seventh ? [at(idx + 6)] : [])];
  let root = 60 + semis[0];
  if (root >= 66) root -= 12; // keep voicings near middle C
  const pitches = semis.map((s) => root + (s - semis[0]));
  // quality from intervals
  const third = semis[1] - semis[0];
  const fifth = semis[2] - semis[0];
  const minor3 = (third % 12 + 12) % 12 === 3;
  const dim = (fifth % 12 + 12) % 12 === 6;
  const rootName = NOTE_NAMES[(rootSemi + scaleSemis[idx % 7]) % 12];
  const quality = dim ? 'dim' : minor3 ? 'm' : '';
  const name = `${rootName}${quality}${seventh ? '7' : ''}`;
  const romanBase = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][idx % 7];
  const roman = minor3 || dim ? romanBase.toLowerCase() + (dim ? '°' : '') : romanBase;
  return { name, roman, pitches };
}

/** 5 common chords in the key — the "Suggest" feature. */
export function suggestChords(key: string, scale: ScaleType): ChordSuggestion[] {
  const degrees = scale === 'major' ? [1, 4, 5, 6, 2] : [1, 6, 7, 4, 3];
  return degrees.map((d) => chordForDegree(key, scale, d));
}
