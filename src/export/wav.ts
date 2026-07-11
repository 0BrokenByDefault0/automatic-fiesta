import * as Tone from 'tone';
import { Project, totalSteps } from '../types';
import { buildInstruments } from '../audio/instruments';
import { triggerNote } from '../audio/engine';
import { download } from './download';

/** Render the loop offline and download as 16-bit WAV. */
export async function exportWav(p: Project) {
  const spStep = 60 / p.bpm / 4;
  const duration = totalSteps(p) * spStep + 1; // 1s tail
  const anySolo = p.tracks.some((t) => t.solo);
  const rendered = await Tone.Offline(() => {
    const inst = buildInstruments(p.fx);
    for (const track of p.tracks) {
      for (const n of track.notes) {
        const swingDelay = n.startStep % 2 === 1 ? (p.swing / 100) * spStep * 0.5 : 0;
        triggerNote(inst, track, n, n.startStep * spStep + swingDelay + 0.02, p.bpm, anySolo);
      }
    }
  }, duration);
  download(encodeWav(rendered.get()!), `${p.name.replace(/\s+/g, '-')}.wav`, 'audio/wav');
}

function encodeWav(buffer: AudioBuffer): ArrayBuffer {
  const numCh = buffer.numberOfChannels;
  const len = buffer.length * numCh * 2;
  const out = new ArrayBuffer(44 + len);
  const view = new DataView(out);
  const writeStr = (off: number, s: string) => [...s].forEach((c, i) => view.setUint8(off + i, c.charCodeAt(0)));
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + len, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numCh, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * numCh * 2, true);
  view.setUint16(32, numCh * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, len, true);
  const chans = Array.from({ length: numCh }, (_, c) => buffer.getChannelData(c));
  let off = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let c = 0; c < numCh; c++) {
      const s = Math.max(-1, Math.min(1, chans[c][i]));
      view.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      off += 2;
    }
  }
  return out;
}
