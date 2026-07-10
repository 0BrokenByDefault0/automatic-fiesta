import * as Tone from 'tone';
import { Project, Track, Note, totalSteps } from '../types';
import { buildInstruments, Instruments } from './instruments';
import { useProjectStore } from '../state/projectStore';
import { useUiStore } from '../state/uiStore';

let live: Instruments | null = null;
let repeatId: number | null = null;

const ensureInstruments = () => (live ??= buildInstruments());
const secPer16th = (bpm: number) => 60 / bpm / 4;

export function triggerNote(inst: Instruments, track: Track, n: Note, time: number, bpm: number) {
  if (track.muted) return;
  const vel = n.velocity / 127;
  if (track.type === 'drum') inst.drum(n.laneIndex, time, vel);
  else if (n.pitch != null) inst.note(n.pitch, n.lengthSteps * secPer16th(bpm), time, vel);
}

export function applyTransportSettings(p: Project) {
  const t = Tone.getTransport();
  t.bpm.value = p.bpm;
  t.swing = p.swing / 100;
  t.swingSubdivision = '16n';
}

export async function play() {
  await Tone.start();
  const inst = ensureInstruments();
  const transport = Tone.getTransport();
  applyTransportSettings(useProjectStore.getState().project);
  let step = 0;
  repeatId = transport.scheduleRepeat((time) => {
    const p = useProjectStore.getState().project;
    const cur = step % totalSteps(p);
    for (const track of p.tracks) {
      for (const n of track.notes) if (n.startStep === cur) triggerNote(inst, track, n, time, p.bpm);
    }
    step++;
  }, '16n');
  transport.start();
  useUiStore.getState().set({ playing: true });
}

export function stop() {
  const transport = Tone.getTransport();
  if (repeatId != null) transport.clear(repeatId);
  repeatId = null;
  transport.stop();
  transport.position = 0;
  useUiStore.getState().set({ playing: false });
}

/** Current playhead step for the playhead overlay (rAF-polled, not React state). */
export function currentStep(p: Project): number {
  const t = Tone.getTransport();
  if (t.state !== 'started') return -1;
  return Math.floor(t.ticks / (t.PPQ / 4)) % totalSteps(p);
}

/** Immediate audition when placing notes / previewing chords. */
export async function audition(track: Track, laneOrPitch: number) {
  await Tone.start();
  const inst = ensureInstruments();
  const now = Tone.now();
  if (track.type === 'drum') inst.drum(laneOrPitch, now, 0.8);
  else inst.note(laneOrPitch, 0.3, now, 0.7);
}

export async function auditionChord(pitches: number[]) {
  await Tone.start();
  const inst = ensureInstruments();
  const now = Tone.now();
  for (const p of pitches) inst.note(p, 0.6, now, 0.7);
}
