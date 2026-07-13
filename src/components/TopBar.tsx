import { useEffect, useRef, useState } from 'react';
import * as Tone from 'tone';
import { useProjectStore, undo, redo } from '../state/projectStore';
import { useUiStore } from '../state/uiStore';
import { play, stop, applyTransportSettings } from '../audio/engine';
import { exportMidi } from '../export/midi';
import { exportWav } from '../export/wav';
import { KEYS } from '../music/theory';
import { Project } from '../types';
import { THEME_LABELS, ThemeName, applyTheme } from '../theme';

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
  const taps = useRef<number[]>([]);

  useEffect(() => {
    const id = setInterval(() => setCanInstall(!!deferredInstall), 1500);
    return () => clearInterval(id);
  }, []);

  const set = (partial: Partial<Project>) => {
    update(partial);
    if (Tone.getTransport().state === 'started') applyTransportSettings({ ...project, ...partial });
  };

  const tapTempo = () => {
    const now = performance.now();
    taps.current = taps.current.filter((t) => now - t < 2500);
    taps.current.push(now);
    if (taps.current.length >= 2) {
      const iv = (taps.current[taps.current.length - 1] - taps.current[0]) / (taps.current.length - 1);
      set({ bpm: Math.max(40, Math.min(220, Math.round(60000 / iv))) });
    }
  };

  return (
    <header className="topbar">
      <span className="logo">
        GROOVE<b>BOX</b>
      </span>
      <button className={`transport ${playing ? 'stop' : 'play'}`} onClick={() => (playing ? stop() : play())} title="Play/Stop (Space)">
        {playing ? '■' : '▶'}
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
      <button onClick={tapTempo} title="Tap 2+ times to set tempo">
        TAP
      </button>
      <label>
        BARS
        <select value={project.lengthBars} onChange={(e) => set({ lengthBars: +e.target.value as Project['lengthBars'] })}>
          {[1, 2, 4, 8].map((b) => (
            <option key={b} value={b}>{b}</option>
          ))}
        </select>
      </label>
      <label>
        KEY
        <select value={project.key} onChange={(e) => set({ key: e.target.value })}>
          {KEYS.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <select value={project.scale} onChange={(e) => set({ scale: e.target.value as Project['scale'] })}>
          <option value="major">MAJ</option>
          <option value="minor">MIN</option>
        </select>
      </label>
      <span className="spacer" />
      <label>
        THEME
        <select
          value={useUiStore((s) => s.theme)}
          onChange={(e) => {
            const t = e.target.value as ThemeName;
            applyTheme(t);
            useUiStore.getState().set({ theme: t });
          }}
        >
          {(Object.keys(THEME_LABELS) as ThemeName[]).map((t) => (
            <option key={t} value={t}>{THEME_LABELS[t]}</option>
          ))}
        </select>
      </label>
      <button onClick={undo} title="Undo (Ctrl+Z)">↩</button>
      <button onClick={redo} title="Redo (Ctrl+Shift+Z)">↪</button>
      <button onClick={() => exportMidi(project)}>MIDI</button>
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
        {rendering ? '…' : 'WAV'}
      </button>
      {canInstall && (
        <button className="install" onClick={() => deferredInstall?.prompt()}>
          INSTALL
        </button>
      )}
    </header>
  );
}
