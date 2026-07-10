import * as Tone from 'tone';
import { pitchName } from '../music/theory';

export interface Instruments {
  /** Trigger drum lane at time with velocity 0-1. Lane order matches DRUM_KIT. */
  drum: (lane: number, time: number, vel: number) => void;
  /** Trigger melodic note (midi pitch) for duration seconds. */
  note: (pitch: number, durSec: number, time: number, vel: number) => void;
  dispose: () => void;
}

/** Fully synthesized kit + poly synth — no samples, works offline and in OfflineAudioContext. */
export function buildInstruments(): Instruments {
  const kick = new Tone.MembraneSynth({ octaves: 6, pitchDecay: 0.04, envelope: { sustain: 0.01, release: 0.4 } }).toDestination();
  const snareNoise = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.18, sustain: 0 } }).toDestination();
  const snareTone = new Tone.MembraneSynth({ pitchDecay: 0.02, octaves: 2, envelope: { sustain: 0, release: 0.1 } }).toDestination();
  const clapFilter = new Tone.Filter(1200, 'bandpass').toDestination();
  const clap = new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.002, decay: 0.25, sustain: 0 } }).connect(clapFilter);
  const hatFilter = new Tone.Filter(8000, 'highpass').toDestination();
  const hatC = new Tone.NoiseSynth({ envelope: { attack: 0.001, decay: 0.05, sustain: 0 } }).connect(hatFilter);
  const hatO = new Tone.NoiseSynth({ envelope: { attack: 0.001, decay: 0.35, sustain: 0 } }).connect(hatFilter);
  const perc = new Tone.MembraneSynth({ pitchDecay: 0.01, octaves: 3, envelope: { sustain: 0, release: 0.08 } }).toDestination();
  kick.volume.value = -2;
  snareNoise.volume.value = -8;
  hatC.volume.value = -14;
  hatO.volume.value = -16;
  clap.volume.value = -10;
  perc.volume.value = -8;

  const synth = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'triangle8' },
    envelope: { attack: 0.02, decay: 0.3, sustain: 0.4, release: 0.6 }
  }).toDestination();
  synth.volume.value = -8;

  const lanes: ((time: number, vel: number) => void)[] = [
    (t, v) => kick.triggerAttackRelease('C1', '8n', t, v),
    (t, v) => {
      snareNoise.triggerAttackRelease('16n', t, v);
      snareTone.triggerAttackRelease('G2', '16n', t, v * 0.5);
    },
    (t, v) => clap.triggerAttackRelease('16n', t, v),
    (t, v) => hatC.triggerAttackRelease('32n', t, v),
    (t, v) => hatO.triggerAttackRelease('8n', t, v),
    (t, v) => perc.triggerAttackRelease('A3', '16n', t, v)
  ];

  return {
    drum: (lane, time, vel) => lanes[lane]?.(time, vel),
    note: (pitch, durSec, time, vel) => synth.triggerAttackRelease(pitchName(pitch), durSec, time, vel),
    dispose: () =>
      [kick, snareNoise, snareTone, clap, clapFilter, hatC, hatO, hatFilter, perc, synth].forEach((n) => n.dispose())
  };
}
