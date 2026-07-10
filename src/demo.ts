import { Project, Track, uid, STEPS_PER_BAR, PITCH_MAX } from './types';
import { DRUM_PATTERNS } from './constants/patterns';
import { chordForDegree } from './music/theory';

const colorFor = { drum: '#f59e0b', chord: '#7c5cf6', melody: '#22c55e' } as const;

export function makeTrack(type: Track['type'], name?: string): Track {
  return {
    id: uid(),
    type,
    name: name ?? (type === 'drum' ? 'Drums' : type === 'chord' ? 'Chords' : 'Melody'),
    color: colorFor[type],
    muted: false,
    notes: []
  };
}

/** Seeded starter project: boom-bap beat + I–vi–IV–V chords in C major, 4 bars. */
export function makeDemoProject(): Project {
  const drums = makeTrack('drum');
  const boomBap = DRUM_PATTERNS.find((p) => p.id === 'boom-bap')!;
  for (let bar = 0; bar < 4; bar++) {
    for (const [lane, step] of boomBap.hits) {
      drums.notes.push({ laneIndex: lane, startStep: bar * STEPS_PER_BAR + step, lengthSteps: 1, velocity: 100 });
    }
  }
  const chords = makeTrack('chord');
  [1, 6, 4, 5].forEach((deg, bar) => {
    for (const pitch of chordForDegree('C', 'major', deg).pitches) {
      chords.notes.push({
        laneIndex: PITCH_MAX - pitch,
        pitch,
        startStep: bar * STEPS_PER_BAR,
        lengthSteps: STEPS_PER_BAR,
        velocity: 90
      });
    }
  });
  return {
    id: uid(),
    name: 'My First Loop',
    bpm: 90,
    swing: 0,
    lengthBars: 4,
    key: 'C',
    scale: 'major',
    tracks: [drums, chords],
    updatedAt: Date.now()
  };
}
