# GrooveBox — DAW Companion PWA: Architecture

> Assumption: single-user, local-first; cloud sync is optional and deferred.

## 1. Overview
- Browser-based loop sketchpad: beginners build drum beats and chord loops in minutes, then export to a real DAW.
- Primary story: open app → pick drum kit → tap steps on a 16-step grid → add a suggested chord progression → hit play → export MIDI/WAV into Ableton/FL.
- Scope guard: **companion, not DAW** — no mixing, no audio recording, no plugin hosting. Loops in, MIDI/WAV out.

## 2. Core Features
- Unified piano roll / step grid: step-sequencer view for drums, note-grid view for chords/melody (same component, two render modes).
- Drum tracks: fixed lanes (Kick, Snare, HH-closed, HH-open, Clap, Perc), toggleable steps.
- Chord track: click to place chords; "Suggest" shows diatonic chords in the project key (maj/min/7th/sus).
- Pattern library: bundled drum patterns (four-on-floor, boom-bap, trap, house…) + chord progressions (I–V–vi–IV, ii–V–I…), insert by tap.
- Transport: play/stop, BPM (40–220), swing %, loop length (1/2/4/8 bars).
- Note editing: velocity, length, quantize-on-input (always snapped; grid resolution 1/8–1/32).
- Export: MIDI (per-track or all) + WAV (offline render via `OfflineAudioContext`).
- Projects: autosave to IndexedDB, offline-first; list/duplicate/delete.
- Onboarding: cached "pattern of the day", inline tips, demo project on first run.
- A11y/theming: dark default, high-contrast toggle, plain-language labels ("Loop length", not "PPQN").

## 3. Minimal Tech Stack
- **Vite + React 18 + TypeScript** (SPA — no server rendering needed; Next.js only if the suggest API must be first-party hosted).
- **PWA**: `vite-plugin-pwa` (Workbox under the hood) + manifest; precache shell + default kit.
- **State**: Zustand — one store per domain: `projectStore`, `transportStore`, `uiStore`. Undo via `zundo` middleware on `projectStore` only.
- **Audio**: Tone.js — `Tone.Transport` for scheduling, `Tone.Sampler` (drums), `Tone.PolySynth` (chords). Grid never touches audio directly; a `SequencerEngine` module subscribes to the store.
- **MIDI**: `@tonejs/midi` for import/export; WebMIDI optional input only.
- **Storage**: IndexedDB via `idb-keyval` (projects) + Cache API (samples). Optional Supabase sync later — behind a `SyncAdapter` interface, not wired into stores.
- **Styling**: Tailwind + Radix primitives (dialog, slider, popover). Grid itself is a single `<canvas>` (perf on iPad), controls are DOM.

## 4. Data Model
```
Project  { id, name, bpm, swing, lengthBars, key, scale, trackIds[], updatedAt }
Track    { id, type:'drum'|'chord'|'melody', name, color, instrumentId, notes: Note[] }
Note     { startStep, lengthSteps, velocity, laneIndex, pitch? }   // pitch only for chord/melody
DrumKit  { id, name, lanes: [{ name, sampleUrl, midiPitch }] }
Pattern  { id, name, type, styleTag, notes: Note[] }               // same Note shape — insertable into any matching track
```
- One `Note` type everywhere; drums ignore `pitch`, melodic tracks map `laneIndex` → pitch row.
- Sparse: only active notes stored; empty grid = empty array.
- All timing in step indices (steps/bar = 16 at 1/16 resolution); seconds computed only in the audio engine.

## 5. UI Architecture
- **TopBar**: transport, BPM/swing steppers, loop-length select, export menu, install button.
- **LeftPanel**: track list (add/mute/color) + pattern browser tabs (Drums | Chords), tap-to-insert.
- **MainGrid**: canvas piano roll/step grid; pinch/wheel zoom, horizontal scroll, playhead overlay.
- **RightPanel** (collapsible sheet on touch): chord suggestions, selected-note properties, contextual tips.
- **iPad/mobile**: panels become bottom sheets; TopBar transport always visible; hit targets ≥ 44px; grid cells sized from viewport.
- Component tree: `App → [TopBar, TrackPanel, GridCanvas, ContextPanel]`; only `GridCanvas` re-renders per frame (playhead), driven by rAF, not React state.

## 6. PWA Specifics
- Precache: app shell, JS/CSS, default drum kit (~10 short samples, <1 MB), bundled pattern JSON, one synth patch.
- Runtime cache (stale-while-revalidate): extra kits, pattern-of-the-day.
- IndexedDB = source of truth for projects; optional Background Sync pushes to cloud when online + opted in.
- `beforeinstallprompt` → custom install button in TopBar; `display: standalone`.
- Feature-detect WebMIDI; if absent, hide live-input UI, keep file import/export.
- Audio unlock: first user gesture calls `Tone.start()` (iOS requirement).

## 7. Interaction Principles
- Tap/click toggles a step; drag paints/erases across cells; drag note edge to resize.
- Long-press (touch) / right-click (mouse) → popover: velocity slider, length, delete.
- Chord track "Suggest": 3–5 diatonic chords for project key/scale; tap previews (audition), tap again places at playhead bar.
- "Pattern help" per drum track: overlay with 2–3 style-matched patterns, ghost-preview on grid before commit.
- Undo/redo (⌘Z, on-screen buttons), clear track, duplicate track/pattern.
- Everything audible on interaction: placing a note plays it (audition feedback).

## 8. Token-Saving Implementation Notes
- Sparse note arrays only; serialize project as compact JSON (short keys optional, gzip via CompressionStream before IndexedDB if large).
- Step indices everywhere; single tempo→seconds conversion in `SequencerEngine`.
- One shared `Note` type + one `Grid` component parameterized by track type — no drum/melody duplication.
- Chord shapes and drum patterns are build-time constants (`patterns.ts`); projects reference `patternId` until user edits (copy-on-write).
- AI suggest endpoints: fixed JSON schema in/out, `max_tokens` capped, no free-form prose; results cached by `(key, scale, mood)` in IndexedDB.

## 9. Example Minimal API Contract
```
POST /api/suggest-chords   { key, scale, mood }      → { chords: [{ name, notes: number[] }] }
POST /api/suggest-pattern  { style, bpmRange }       → { patterns: [{ name, notes: Note[] }] }
```
- Both optional/online-only; app fully functional offline via bundled constants.

## 10. Onboarding & Guidance
- First run: pre-loaded demo project + 30-second coach-mark tour (grid → play → suggest → export → install), skippable, never repeats.
- Contextual tooltips on empty tracks: "Tap here to add a kick on every beat" with one-tap apply.
- Empty project is never blank: one example drum pattern + chord loop seeded, clearly deletable.
