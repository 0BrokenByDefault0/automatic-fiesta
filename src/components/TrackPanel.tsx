import { useProjectStore } from '../state/projectStore';
import { useUiStore } from '../state/uiStore';
import { DRUM_PATTERNS, PROGRESSIONS } from '../constants/patterns';
import { TrackType } from '../types';

export function TrackPanel() {
  const project = useProjectStore((s) => s.project);
  const { addTrack, removeTrack, duplicateTrack, toggleMute, clearTrack, applyDrumPattern, applyProgression } =
    useProjectStore.getState();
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
            <button
              className={`mini ${t.muted ? 'muted' : ''}`}
              title={t.muted ? 'Unmute' : 'Mute'}
              onClick={(e) => {
                e.stopPropagation();
                toggleMute(t.id);
              }}
            >
              M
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
        <button className="clear" onClick={() => clearTrack(selected.id)}>
          Clear "{selected.name}"
        </button>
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
