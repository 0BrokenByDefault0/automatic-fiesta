import { useEffect } from 'react';
import { useProjectStore, undo, redo } from './state/projectStore';
import { useUiStore, dismissTour } from './state/uiStore';
import { loadSavedProject, startAutosave } from './storage';
import { useSampleStore } from './state/sampleStore';
import { TopBar } from './components/TopBar';
import { TrackPanel } from './components/TrackPanel';
import { GridCanvas } from './components/GridCanvas';
import { ContextPanel } from './components/ContextPanel';

export default function App() {
  const project = useProjectStore((s) => s.project);
  const selectedId = useUiStore((s) => s.selectedTrackId) ?? project.tracks[0]?.id;
  const showTour = useUiStore((s) => s.showTour);
  const track = project.tracks.find((t) => t.id === selectedId) ?? project.tracks[0];

  useEffect(() => {
    loadSavedProject().then((saved) => {
      if (saved) {
        useProjectStore.getState().setProject(saved);
        useProjectStore.temporal.getState().clear();
      }
    });
    useSampleStore.getState().load();
    const unsub = startAutosave();
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        e.shiftKey ? redo() : undo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      unsub();
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <div className="app">
      <TopBar />
      <div className="body">
        <TrackPanel />
        <main className="main">
          {track ? (
            <>
              <div className="track-title" style={{ color: track.color }}>
                {track.name} <span className="ttype">{track.type}</span>
              </div>
              <GridCanvas key={`${track.id}-${project.lengthBars}`} track={track} project={project} />
            </>
          ) : (
            <p className="empty">Add a track to get started.</p>
          )}
        </main>
        {track && <ContextPanel trackId={track.id} />}
      </div>
      {showTour && (
        <div className="tour" onClick={dismissTour}>
          <div className="tour-card" onClick={(e) => e.stopPropagation()}>
            <h2>Welcome to GrooveBox 🎛</h2>
            <ol>
              <li><b>Tap the grid</b> to add drum hits — a demo beat is already loaded.</li>
              <li>Hit <b>▶ Play</b>, then tweak BPM and swing.</li>
              <li>Select the <b>Chords</b> track and tap a suggested chord.</li>
              <li><b>Export MIDI or WAV</b> and drop it into your DAW.</li>
            </ol>
            <p className="hint">Works offline once loaded — install it from the top bar.</p>
            <button onClick={dismissTour}>Let's go</button>
          </div>
        </div>
      )}
    </div>
  );
}
