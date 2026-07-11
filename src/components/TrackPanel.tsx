import { useProjectStore } from '../state/projectStore';
import { useUiStore } from '../state/uiStore';
import { DRUM_PATTERNS, PROGRESSIONS } from '../constants/patterns';
import { TrackType } from '../types';
import { Knob } from './Knob';

export function TrackPanel() {
  const project = useProjectStore((s) => s.project);
  const {
    addTrack,
    removeTrack,
    duplicateTrack,
    toggleMute,
    toggleSolo,
    setTrackVolume,
    clearTrack,
    humanizeTrack,
    applyDrumPattern,
    applyProgression
  } = useProjectStore.getState();
  const selectedId = useUiStore((s) => s.selectedTrackId) ?? project.tracks[0]?.id;
  const select = (id: string) => useUiStore.getState().set({ selectedTrackId: id });
  const selected = project.tracks.find((t) => t.id === selectedId);

  return (
    <aside className="track-panel">
      <div className="panel-head">
        <h2>Tracks</h2>
        <div className="add-buttons">
          {(['drum', 'chord', 'melody'] as TrackType[]).map((t) => (
            <button key={t} onClick={() => addTrack(t)} title={`Add ${t} track`}>
              +{t}
            </button>
          ))}
        </div>
      </div>
      <ul className="track-list">
        {project.tracks.map((t) => (
          <li key={t.id} className={t.id === selectedId ? 'selected' : ''} onClick={() => select(t.id)}>
            <span className="swatch" style={{ background: t.color }} />
            <span className="tname">{t.name}</span>
            <Knob
              label=""
              size={26}
              min={-24}
              max={6}
              defaultValue={0}
              value={t.volume}
              onChange={(v) => setTrackVolume(t.id, v)}
              format={(v) => `${v > 0 ? '+' : ''}${v}`}
            />
            <button
              className={`mini ${t.muted ? 'active-red' : ''}`}
              title={t.muted ? 'Unmute' : 'Mute'}
              onClick={(e) => {
                e.stopPropagation();
                toggleMute(t.id);
              }}
            >
              M
            </button>
            <button
              className={`mini ${t.solo ? 'active-blue' : ''}`}
              title="Solo"
              onClick={(e) => {
                e.stopPropagation();
                toggleSolo(t.id);
              }}
            >
              S
            </button>
            <button
              className="mini"
              title="Duplicate"
              onClick={(e) => {
                e.stopPropagation();
                duplicateTrack(t.id);
              }}
            >
              ⧉
            </button>
            <button
              className="mini"
              title="Delete"
              onClick={(e) => {
                e.stopPropagation();
                removeTrack(t.id);
              }}
            >
              ✕
            </button>
          </li>
        ))}
      </ul>
      {selected && (
        <div className="row-buttons">
          <button onClick={() => clearTrack(selected.id)}>Clear</button>
          {selected.type !== 'chord' && (
            <button onClick={() => humanizeTrack(selected.id)} title="Randomize velocities for a human feel">
              Humanize
            </button>
          )}
        </div>
      )}

      {selected?.type === 'drum' && (
        <section>
          <h3>Drum patterns</h3>
          <p className="hint">Tap to fill the selected track.</p>
          {DRUM_PATTERNS.map((p) => (
            <button key={p.id} className="pattern" onClick={() => applyDrumPattern(selected.id, p)}>
              {p.name}
            </button>
          ))}
        </section>
      )}
      {selected?.type === 'chord' && (
        <section>
          <h3>Progressions</h3>
          <p className="hint">In {project.key} {project.scale} — one chord per bar.</p>
          {PROGRESSIONS.map((p) => (
            <button key={p.id} className="pattern" onClick={() => applyProgression(selected.id, p)}>
              {p.name}
            </button>
          ))}
        </section>
      )}
    </aside>
  );
}
