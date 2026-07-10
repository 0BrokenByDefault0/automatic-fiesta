import { Midi } from '@tonejs/midi';
import { Project, DRUM_KIT } from '../types';
import { download } from './download';

export function exportMidi(p: Project) {
  const midi = new Midi();
  midi.header.setTempo(p.bpm);
  const ticksPerStep = midi.header.ppq / 4;
  for (const track of p.tracks) {
    if (!track.notes.length) continue;
    const t = midi.addTrack();
    t.name = track.name;
    if (track.type === 'drum') t.channel = 9;
    for (const n of track.notes) {
      const pitch = track.type === 'drum' ? DRUM_KIT[n.laneIndex]?.midiPitch ?? 36 : n.pitch;
      if (pitch == null) continue;
      t.addNote({
        midi: pitch,
        ticks: n.startStep * ticksPerStep,
        durationTicks: Math.max(1, n.lengthSteps * ticksPerStep),
        velocity: n.velocity / 127
      });
    }
  }
  download(new Uint8Array(midi.toArray()).buffer as ArrayBuffer, `${p.name.replace(/\s+/g, '-')}.mid`, 'audio/midi');
}
