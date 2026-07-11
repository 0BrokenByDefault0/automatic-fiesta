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
  solo: boolean;
  volume: number; // dB, -24..+6
  /** Drum tracks: sample id per lane, null/undefined = built-in synth. */
  sampleMap?: (string | null)[];
  notes: Note[];
}

/** Master texture chain, all 0-100. */
export interface ProjectFx {
  drive: number;
  crush: number;
  dust: number; // darkening lowpass
}

export interface Project {
  id: string;
  name: string;
  bpm: number;
  swing: number; // 0-100
  lengthBars: 1 | 2 | 4 | 8;
  key: string; // 'C', 'C#', ...
  scale: ScaleType;
  fx: ProjectFx;
  tracks: Track[];
  updatedAt: number;
}

/** Backfill fields missing from projects saved by older versions. */
export const normalizeProject = (p: Project): Project => ({
  ...p,
  fx: p.fx ?? { drive: 0, crush: 0, dust: 0 },
  tracks: p.tracks.map((t) => ({ ...t, solo: t.solo ?? false, volume: t.volume ?? 0 }))
});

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
