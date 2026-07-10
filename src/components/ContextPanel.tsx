import { useProjectStore } from '../state/projectStore';
import { useUiStore } from '../state/uiStore';
import { suggestChords } from '../music/theory';
import { auditionChord } from '../audio/engine';

export function ContextPanel({ trackId }: { trackId: string }) {
  const project = useProjectStore((s) => s.project);
  const placeChord = useProjectStore((s) => s.placeChord);
  const selectedBar = useUiStore((s) => s.selectedBar);
  const track = project.tracks.find((t) => t.id === trackId);
  if (!track) return null;

  if (track.type === 'chord') {
    const chords = suggestChords(project.key, project.scale);
    return (
      <aside className="context-panel">
        <h3>Suggested chords</h3>
        <p className="hint">
          Key of {project.key} {project.scale}. Tap to place on bar {selectedBar + 1}.
        </p>
        {chords.map((c) => (
          <button
            key={c.roman}
            className="chord"
            onClick={() => {
              auditionChord(c.pitches);
              placeChord(track.id, Math.min(selectedBar, project.lengthBars - 1), c.pitches);
            }}
          >
            <b>{c.name}</b> <span className="roman">{c.roman}</span>
          </button>
        ))}
      </aside>
    );
  }
  return (
    <aside className="context-panel">
      <h3>Tips</h3>
      {track.type === 'drum' ? (
        <ul className="tips">
          <li>Kick on steps 1, 5, 9, 13 = a steady dance beat.</li>
          <li>Snare or clap on 5 and 13 is the classic backbeat.</li>
          <li>Hats every 2 steps keep the groove moving — add swing!</li>
          <li>Try a pattern from the left panel, then tweak it.</li>
        </ul>
      ) : (
        <ul className="tips">
          <li>Tap cells to add notes; drag to paint runs.</li>
          <li>Stay on the highlighted rows near your key's root.</li>
          <li>Copy the rhythm of your kick for an easy bassline.</li>
        </ul>
      )}
    </aside>
  );
}
