import * as Tone from 'tone';
import { pitchName } from '../music/theory';
import { ProjectFx } from '../types';

export interface Instruments {
  /** Built-in synth drum lane at time with velocity gain. Lane order matches DRUM_KIT. */
  drum: (lane: number, time: number, vel: number) => void;
  /** One-shot sample playback (polyphonic). Closed hat (lane 3) chokes open hat (lane 4). */
  sample: (buffer: AudioBuffer, lane: number, time: number, vel: number) => void;
  /** Melodic note (midi pitch) for duration seconds. */
  note: (pitch: number, durSec: number, time: number, vel: number) => void;
  setFx: (fx: ProjectFx) => void;
  dispose: () => void;
}

/**
 * Synthesized kit + poly synth, all routed through a master "texture" chain:
 * drive -> bitcrush -> dust (lowpass) -> glue compressor. SP-404-style grime.
 */
export function buildInstruments(fx?: ProjectFx): Instruments {
  const input = new Tone.Gain(0.9);
  const drive = new Tone.Distortion({ distortion: 0.4, wet: 0, oversample: '2x' });
  // Bit-depth reduction via amplitude quantization — plain WaveShaper, no AudioWorklet
  // (Tone.BitCrusher needs a worklet module, which sandboxed/file contexts block).
  const crusher = new Tone.WaveShaper((x) => x, 2048);
  const setCrush = (v: number) => {
    const bits = 12 - 8 * (v / 100);
    const levels = Math.pow(2, bits);
    const mix = v / 100;
    crusher.setMap((x) => (Math.round(x * levels) / levels) * mix + x * (1 - mix));
  };
  const dust = new Tone.Filter(18000, 'lowpass');
  const comp = new Tone.Compressor({ threshold: -16, ratio: 3, attack: 0.005, release: 0.12 });
  const limiter = new Tone.Limiter(-1).toDestination();
  input.chain(drive, crusher, dust, comp, limiter);

  // Dusty boom-bap voicings: deep saggy kick, dark snare, filtered hats
  const kick = new Tone.MembraneSynth({
    pitchDecay: 0.07,
    octaves: 7,
    envelope: { attack: 0.002, decay: 0.45, sustain: 0.01, release: 0.6 }
  }).connect(input);
  const snareFilter = new Tone.Filter(4200, 'lowpass').connect(input);
  const snareNoise = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.2, sustain: 0 } }).connect(snareFilter);
  const snareTone = new Tone.MembraneSynth({ pitchDecay: 0.03, octaves: 2, envelope: { sustain: 0, release: 0.1 } }).connect(input);
  const clapFilter = new Tone.Filter({ frequency: 1100, type: 'bandpass', Q: 1.4 }).connect(input);
  const clap = new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.002, decay: 0.3, sustain: 0 } }).connect(clapFilter);
  const hatFilter = new Tone.Filter({ frequency: 6500, type: 'bandpass', Q: 1 }).connect(input);
  const hatC = new Tone.NoiseSynth({ envelope: { attack: 0.001, decay: 0.045, sustain: 0 } }).connect(hatFilter);
  const hatO = new Tone.NoiseSynth({ envelope: { attack: 0.001, decay: 0.4, sustain: 0 } }).connect(hatFilter);
  const perc = new Tone.MembraneSynth({ pitchDecay: 0.015, octaves: 3, envelope: { sustain: 0, release: 0.08 } }).connect(input);
  kick.volume.value = -1;
  snareNoise.volume.value = -7;
  snareTone.volume.value = -10;
  hatC.volume.value = -14;
  hatO.volume.value = -16;
  clap.volume.value = -9;
  perc.volume.value = -9;

  const synth = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'triangle8' },
    envelope: { attack: 0.02, decay: 0.3, sustain: 0.4, release: 0.6 }
  }).connect(input);
  synth.volume.value = -9;

  const lanes: ((time: number, vel: number) => void)[] = [
    (t, v) => kick.triggerAttackRelease('C1', '8n', t, v),
    (t, v) => {
      snareNoise.triggerAttackRelease('16n', t, v);
      snareTone.triggerAttackRelease('A2', '16n', t, v * 0.6);
    },
    (t, v) => clap.triggerAttackRelease('16n', t, v),
    (t, v) => {
      hatO.triggerRelease(t); // choke open hat
      hatC.triggerAttackRelease('32n', t, v);
    },
    (t, v) => hatO.triggerAttackRelease('8n', t, v),
    (t, v) => perc.triggerAttackRelease('D3', '16n', t, v)
  ];

  let openHatSrc: Tone.ToneBufferSource | null = null;
  const sample = (buffer: AudioBuffer, lane: number, time: number, vel: number) => {
    const gain = new Tone.Gain(Math.min(1.2, vel)).connect(input);
    const src = new Tone.ToneBufferSource(buffer).connect(gain);
    src.onended = () => {
      src.dispose();
      gain.dispose();
    };
    src.start(time);
    if (lane === 4) openHatSrc = src;
    if (lane === 3 && openHatSrc) {
      try {
        openHatSrc.stop(time);
      } catch {
        /* already stopped */
      }
      openHatSrc = null;
    }
  };

  const setFx = (f: ProjectFx) => {
    drive.wet.value = f.drive / 100;
    drive.distortion = 0.3 + 0.5 * (f.drive / 100);
    setCrush(f.crush);
    dust.frequency.value = 16000 * Math.pow(1400 / 16000, f.dust / 100);
  };
  if (fx) setFx(fx);

  return {
    drum: (lane, time, vel) => lanes[lane]?.(time, vel),
    sample,
    note: (pitch, durSec, time, vel) => synth.triggerAttackRelease(pitchName(pitch), durSec, time, Math.min(1, vel)),
    setFx,
    dispose: () =>
      [input, drive, crusher, dust, comp, limiter, kick, snareFilter, snareNoise, snareTone, clapFilter, clap, hatFilter, hatC, hatO, perc, synth].forEach(
        (n) => n.dispose()
      )
  };
}
