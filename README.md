# GrooveBox — DAW Companion PWA

Beginner-friendly drum & chord loop maker in the browser. Sketch a beat on a step grid, drop in suggested chords, then export **MIDI/WAV** into Ableton, FL Studio, or any DAW. Installable PWA, works fully offline (all sounds are synthesized — no samples to download).

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the full design.

**Now also on iOS**: [`ios/`](./ios/README.md) contains **GrooveBox: Third Eye** — a native
AUv3 instrument + standalone iPhone app with the same drum engine, chord track, and
Drive/Crush/Dust grime bus, in a psychedelic wireframe-cosmos UI. Loads in AUM,
GarageBand, Loopy Pro, Logic for iPad, etc.

## Run

```bash
npm install
npm run dev      # dev server
npm run build    # type-check + production build with service worker
npm run preview  # serve the build
```

## Features

- Step sequencer (drums: Kick/Snare/Clap/Hats/Perc) + piano roll (chords/melody), canvas-rendered, touch-friendly.
- Tap to toggle steps, drag to paint; every placement auditions the sound.
- Pattern library: 6 drum patterns, 5 chord progressions; key-aware chord suggestions (tap a bar, tap a chord).
- Transport: play/stop, BPM 40–220, swing, 1/2/4/8 bar loops; project key/scale.
- Undo/redo (Ctrl/Cmd+Z), mute/duplicate/clear tracks.
- Export MIDI (`@tonejs/midi`, drums on ch. 10) and WAV (offline render).
- Autosave to IndexedDB; demo project + 30-second tour on first run.
- PWA: precached app shell, install prompt, standalone mode.

## Stack

Vite · React 18 · TypeScript · Tone.js · Zustand (+zundo undo) · idb-keyval · vite-plugin-pwa.

Deviations from the architecture doc, for MVP scope: plain CSS instead of Tailwind/Radix; single autosaved project instead of a project browser; velocity/length editing and the suggest API are not wired yet (defaults used; suggestions come from bundled music-theory constants, fully offline).
