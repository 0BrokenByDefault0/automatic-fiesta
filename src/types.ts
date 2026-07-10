export type TrackType = 'drum' | 'chord' | 'melody';
export type ScaleType = 'major' | 'minor';

export const STEPS_PER_BAR = 16;
/** Melodic pitch range shown in the piano roll (C3..B5). */
export const PITCH_MIN = 48;
export const PITCH_MAX = 83;

export interface Note {
  startStep: number;
  lengthSteps: number;
  velocity: number; // 1-127
  laneIndex: number; // drum lane, or row (PITCH_MAX - pitch) for melodic
  pitch?: number; // midi pitch, melodic tracks only
}

export interface Track {
  id: string;
  type: TrackType;
  name: string;
  color: string;
  muted: boolean;
  notes: Note[];
}

export interface Project {
  id: string;
  name: string;
  bpm: number;
  swing: number; // 0-100
  lengthBars: 1 | 2 | 4 | 8;
  key: string; // 'C', 'C#', ...
  scale: ScaleType;
  tracks: Track[];
  updatedAt: number;
}

export interface DrumLane {
  name: string;
  midiPitch: number;
}

/** Built-in synthesized kit — lane order is the grid row order. */
export const DRUM_KIT: DrumLane[] = [
  { name: 'Kick', midiPitch: 36 },
  { name: 'Snare', midiPitch: 38 },
  { name: 'Clap', midiPitch: 39 },
  { name: 'Hat Closed', midiPitch: 42 },
  { name: 'Hat Open', midiPitch: 46 },
  { name: 'Perc', midiPitch: 47 }
];

export const totalSteps = (p: Project) => p.lengthBars * STEPS_PER_BAR;
export const uid = () => Math.random().toString(36).slice(2, 10);
