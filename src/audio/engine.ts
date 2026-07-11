import * as Tone from 'tone';
import { Project, Track, Note, totalSteps } from '../types';
import { buildInstruments, Instruments } from './instruments';
import { useProjectStore } from '../state/projectStore';
import { useUiStore } from '../state/uiStore';
import { getSampleBuffer } from '../state/sampleStore';

let live: Instruments | null = null;
let repeatId: number | null = null;

const ensureInstruments = () => (live ??= buildInstruments(useProjectStore.getState().project.fx));
const secPer16th = (bpm: number) => 60 / bpm / 4;
const dbToGain = (db: number) => Math.pow(10, db / 20);

export function triggerNote(inst: Instruments, track: Track, n: Note, time: number, bpm: number, anySolo: boolean) {
  if (track.muted || (anySolo && !track.solo)) return;
  const vel = (n.velocity / 127) * dbToGain(track.volume ?? 0);
  if (track.type === 'drum') {
    const sampleId = track.sampleMap?.[n.laneIndex];
    const buf = sampleId ? getSampleBuffer(sampleId) : undefined;
    if (buf) inst.sample(buf, n.laneIndex, time, vel);
    else inst.drum(n.laneIndex, time, vel);
  } else if (n.pitch != null) {
    inst.note(n.pitch, n.lengthSteps * secPer16th(bpm), time, vel);
  }
}

export function applyTransportSettings(p: Project) {
  const t = Tone.getTransport();
  t.bpm.value = p.bpm;
  t.swing = p.swing / 100;
  t.swingSubdivision = '16n';
}

/** Live-update the master texture chain (called from the FX knobs). */
export function applyFx() {
  live?.setFx(useProjectStore.getState().project.fx);
}

export async function play() {
  await Tone.start();
  const inst = ensureInstruments();
  const transport = Tone.getTransport();
  applyTransportSettings(useProjectStore.getState().project);
  inst.setFx(useProjectStore.getState().project.fx);
  let step = 0;
  repeatId = transport.scheduleRepeat((time) => {
    const p = useProjectStore.getState().project;
    const cur = step % totalSteps(p);
    const anySolo = p.tracks.some((t) => t.solo);
    for (const track of p.tracks) {
      for (const n of track.notes) if (n.startStep === cur) triggerNote(inst, track, n, time, p.bpm, anySolo);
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

/** Immediate audition when placing notes / previewing sounds. */
export async function audition(track: Track, laneOrPitch: number) {
  await Tone.start();
  const inst = ensureInstruments();
  const now = Tone.now();
  if (track.type === 'drum') {
    const sampleId = track.sampleMap?.[laneOrPitch];
    const buf = sampleId ? getSampleBuffer(sampleId) : undefined;
    if (buf) inst.sample(buf, laneOrPitch, now, 0.8);
    else inst.drum(laneOrPitch, now, 0.8);
  } else {
    inst.note(laneOrPitch, 0.3, now, 0.7);
  }
}

export async function auditionSample(sampleId: string) {
  await Tone.start();
  const buf = getSampleBuffer(sampleId);
  if (buf) ensureInstruments().sample(buf, -1, Tone.now(), 0.8);
}

export async function auditionChord(pitches: number[]) {
  await Tone.start();
  const inst = ensureInstruments();
  const now = Tone.now();
  for (const p of pitches) inst.note(p, 0.6, now, 0.7);
}
