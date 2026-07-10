import { useEffect, useState } from 'react';
import * as Tone from 'tone';
import { useProjectStore, undo, redo } from '../state/projectStore';
import { useUiStore } from '../state/uiStore';
import { play, stop, applyTransportSettings } from '../audio/engine';
import { exportMidi } from '../export/midi';
import { exportWav } from '../export/wav';
import { KEYS } from '../music/theory';
import { Project } from '../types';

let deferredInstall: { prompt: () => void } | null = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstall = e as unknown as { prompt: () => void };
});

export function TopBar() {
  const project = useProjectStore((s) => s.project);
  const update = useProjectStore((s) => s.update);
  const playing = useUiStore((s) => s.playing);
  const [canInstall, setCanInstall] = useState(false);
  const [rendering, setRendering] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setCanInstall(!!deferredInstall), 1500);
    return () => clearInterval(id);
  }, []);

  const set = (partial: Partial<Project>) => {
    update(partial);
    if (Tone.getTransport().state === 'started') applyTransportSettings({ ...project, ...partial });
  };

  return (
    <header className="topbar">
      <span className="logo">GrooveBox</span>
      <button className={`play ${playing ? 'stop' : ''}`} onClick={() => (playing ? stop() : play())}>
        {playing ? '■ Stop' : '▶ Play'}
      </button>
      <label>
        BPM
        <input
          type="number"
          min={40}
          max={220}
          value={project.bpm}
          onChange={(e) => set({ bpm: Math.max(40, Math.min(220, +e.target.value || 90)) })}
        />
      </label>
      <label>
        Swing
        <input type="range" min={0} max={100} value={project.swing} onChange={(e) => set({ swing: +e.target.value })} />
      </label>
      <label>
        Bars
        <select value={project.lengthBars} onChange={(e) => set({ lengthBars: +e.target.value as Project['lengthBars'] })}>
          {[1, 2, 4, 8].map((b) => (
            <option key={b} value={b}>{b}</option>
          ))}
        </select>
      </label>
      <label>
        Key
        <select value={project.key} onChange={(e) => set({ key: e.target.value })}>
          {KEYS.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <select value={project.scale} onChange={(e) => set({ scale: e.target.value as Project['scale'] })}>
          <option value="major">major</option>
          <option value="minor">minor</option>
        </select>
      </label>
      <span className="spacer" />
      <button onClick={undo} title="Undo (Ctrl+Z)">↩</button>
      <button onClick={redo} title="Redo">↪</button>
      <button onClick={() => exportMidi(project)}>MIDI ⬇</button>
      <button
        disabled={rendering}
        onClick={async () => {
          setRendering(true);
          try {
            await exportWav(project);
          } finally {
            setRendering(false);
          }
        }}
      >
        {rendering ? 'Rendering…' : 'WAV ⬇'}
      </button>
      {canInstall && (
        <button className="install" onClick={() => deferredInstall?.prompt()}>
          Install
        </button>
      )}
    </header>
  );
}
