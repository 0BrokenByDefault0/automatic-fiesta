import { useRef } from 'react';
import { useProjectStore } from '../state/projectStore';
import { useUiStore } from '../state/uiStore';
import { useSampleStore } from '../state/sampleStore';
import { suggestChords } from '../music/theory';
import { audition, auditionChord, auditionSample, applyFx, applyTransportSettings } from '../audio/engine';
import { DRUM_KIT } from '../types';
import { Knob } from './Knob';

function MasterSection() {
  const project = useProjectStore((s) => s.project);
  const { setFx, update } = useProjectStore.getState();
  const fx = (k: 'drive' | 'crush' | 'dust') => (v: number) => {
    setFx({ [k]: v });
    applyFx();
  };
  return (
    <section className="master">
      <h3>Master</h3>
      <div className="knob-row">
        <Knob label="Swing" min={0} max={100} defaultValue={0} value={project.swing}
          onChange={(v) => { update({ swing: v }); applyTransportSettings({ ...project, swing: v }); }} format={(v) => `${v}%`} />
        <Knob label="Drive" min={0} max={100} defaultValue={0} value={project.fx.drive} onChange={fx('drive')} format={(v) => `${v}%`} />
        <Knob label="Crush" min={0} max={100} defaultValue={0} value={project.fx.crush} onChange={fx('crush')} format={(v) => `${v}%`} />
        <Knob label="Dust" min={0} max={100} defaultValue={0} value={project.fx.dust} onChange={fx('dust')} format={(v) => `${v}%`} />
      </div>
      <p className="hint">Drive + Crush + Dust = dusty tape grime on the whole mix.</p>
    </section>
  );
}

function DrumSounds({ trackId }: { trackId: string }) {
  const project = useProjectStore((s) => s.project);
  const samples = useSampleStore((s) => s.samples);
  const importFiles = useSampleStore((s) => s.importFiles);
  const assignSample = useProjectStore((s) => s.assignSample);
  const fileRef = useRef<HTMLInputElement>(null);
  const track = project.tracks.find((t) => t.id === trackId);
  if (!track) return null;

  return (
    <section>
      <h3>Sounds</h3>
      <p className="hint">Per pad: built-in synth or your own sample.</p>
      {DRUM_KIT.map((lane, i) => (
        <div key={lane.name} className="lane-row">
          <button className="lane-name" onClick={() => audition(track, i)} title="Preview">
            {lane.name}
          </button>
          <select
            value={track.sampleMap?.[i] ?? ''}
            onChange={(e) => assignSample(track.id, i, e.target.value || null)}
          >
            <option value="">Synth</option>
            {samples.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
      ))}
      <input
        ref={fileRef}
        type="file"
        accept="audio/*"
        multiple
        hidden
        onChange={(e) => e.target.files && importFiles(e.target.files)}
      />
      <button className="pattern" onClick={() => fileRef.current?.click()}>
        + Import samples…
      </button>
      {samples.length > 0 && (
        <div className="sample-list">
          {samples.map((s) => (
            <button key={s.id} className="chip" onClick={() => auditionSample(s.id)} title="Preview sample">
              {s.name}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

export function ContextPanel({ trackId }: { trackId: string }) {
  const project = useProjectStore((s) => s.project);
  const placeChord = useProjectStore((s) => s.placeChord);
  const selectedBar = useUiStore((s) => s.selectedBar);
  const track = project.tracks.find((t) => t.id === trackId);
  if (!track) return null;

  return (
    <aside className="context-panel">
      <MasterSection />
      {track.type === 'chord' && (
        <section>
          <h3>Suggested chords</h3>
          <p className="hint">
            Key of {project.key} {project.scale}. Tap to place on bar {selectedBar + 1}.
          </p>
          {suggestChords(project.key, project.scale).map((c) => (
            <button
              key={c.roman}
              className="chord-btn"
              onClick={() => {
                auditionChord(c.pitches);
                placeChord(track.id, Math.min(selectedBar, project.lengthBars - 1), c.pitches);
              }}
            >
              <b>{c.name}</b> <span className="roman">{c.roman}</span>
            </button>
          ))}
        </section>
      )}
      {track.type === 'drum' && <DrumSounds trackId={track.id} />}
      {track.type === 'melody' && (
        <section>
          <h3>Tips</h3>
          <ul className="tips">
            <li>Tap cells to add notes; drag to paint runs.</li>
            <li>Hold a note to cycle its velocity.</li>
            <li>Copy the rhythm of your kick for an easy bassline.</li>
          </ul>
        </section>
      )}
    </aside>
  );
}
