import { create } from 'zustand';
import { temporal } from 'zundo';
import { Note, Project, Track, STEPS_PER_BAR, PITCH_MAX, totalSteps, uid } from '../types';
import { DrumPattern, Progression } from '../constants/patterns';
import { chordForDegree } from '../music/theory';
import { makeDemoProject, makeTrack } from '../demo';

interface ProjectState {
  project: Project;
  setProject: (p: Project) => void;
  update: (partial: Partial<Project>) => void;
  toggleStep: (trackId: string, laneIndex: number, step: number, pitch?: number) => void;
  placeChord: (trackId: string, bar: number, pitches: number[]) => void;
  removeChordAt: (trackId: string, bar: number) => void;
  addTrack: (type: Track['type']) => void;
  removeTrack: (trackId: string) => void;
  duplicateTrack: (trackId: string) => void;
  toggleMute: (trackId: string) => void;
  clearTrack: (trackId: string) => void;
  applyDrumPattern: (trackId: string, pattern: DrumPattern) => void;
  applyProgression: (trackId: string, prog: Progression) => void;
}

const touch = (p: Project): Project => ({ ...p, updatedAt: Date.now() });

function mapTrack(p: Project, trackId: string, fn: (t: Track) => Track): Project {
  return touch({ ...p, tracks: p.tracks.map((t) => (t.id === trackId ? fn(t) : t)) });
}

export const useProjectStore = create<ProjectState>()(
  temporal(
    (set) => ({
      project: makeDemoProject(),
      setProject: (project) => set({ project }),
      update: (partial) =>
        set((s) => {
          const p = touch({ ...s.project, ...partial });
          if (partial.lengthBars) {
            const max = totalSteps(p);
            p.tracks = p.tracks.map((t) => ({ ...t, notes: t.notes.filter((n) => n.startStep < max) }));
          }
          return { project: p };
        }),
      toggleStep: (trackId, laneIndex, step, pitch) =>
        set((s) => ({
          project: mapTrack(s.project, trackId, (t) => {
            const existing = t.notes.find((n) => n.laneIndex === laneIndex && n.startStep === step);
            const notes = existing
              ? t.notes.filter((n) => n !== existing)
              : [...t.notes, { laneIndex, startStep: step, lengthSteps: 1, velocity: 100, pitch } as Note];
            return { ...t, notes };
          })
        })),
      placeChord: (trackId, bar, pitches) =>
        set((s) => ({
          project: mapTrack(s.project, trackId, (t) => {
            const start = bar * STEPS_PER_BAR;
            const kept = t.notes.filter((n) => n.startStep < start || n.startStep >= start + STEPS_PER_BAR);
            const added = pitches.map((pitch) => ({
              laneIndex: PITCH_MAX - pitch,
              pitch,
              startStep: start,
              lengthSteps: STEPS_PER_BAR,
              velocity: 90
            }));
            return { ...t, notes: [...kept, ...added] };
          })
        })),
      removeChordAt: (trackId, bar) =>
        set((s) => ({
          project: mapTrack(s.project, trackId, (t) => {
            const start = bar * STEPS_PER_BAR;
            return { ...t, notes: t.notes.filter((n) => n.startStep < start || n.startStep >= start + STEPS_PER_BAR) };
          })
        })),
      addTrack: (type) => set((s) => ({ project: touch({ ...s.project, tracks: [...s.project.tracks, makeTrack(type)] }) })),
      removeTrack: (trackId) =>
        set((s) => ({ project: touch({ ...s.project, tracks: s.project.tracks.filter((t) => t.id !== trackId) }) })),
      duplicateTrack: (trackId) =>
        set((s) => {
          const src = s.project.tracks.find((t) => t.id === trackId);
          if (!src) return s;
          const copy: Track = { ...src, id: uid(), name: `${src.name} copy`, notes: src.notes.map((n) => ({ ...n })) };
          return { project: touch({ ...s.project, tracks: [...s.project.tracks, copy] }) };
        }),
      toggleMute: (trackId) => set((s) => ({ project: mapTrack(s.project, trackId, (t) => ({ ...t, muted: !t.muted })) })),
      clearTrack: (trackId) => set((s) => ({ project: mapTrack(s.project, trackId, (t) => ({ ...t, notes: [] })) })),
      applyDrumPattern: (trackId, pattern) =>
        set((s) => ({
          project: mapTrack(s.project, trackId, (t) => {
            const notes: Note[] = [];
            for (let bar = 0; bar < s.project.lengthBars; bar++) {
              for (const [laneIndex, step] of pattern.hits) {
                notes.push({ laneIndex, startStep: bar * STEPS_PER_BAR + step, lengthSteps: 1, velocity: 100 });
              }
            }
            return { ...t, notes };
          })
        })),
      applyProgression: (trackId, prog) =>
        set((s) => {
          let p = s.project;
          if (p.lengthBars < prog.degrees.length) p = touch({ ...p, lengthBars: prog.degrees.length as Project['lengthBars'] });
          p = mapTrack(p, trackId, (t) => {
            const notes: Note[] = [];
            prog.degrees.forEach((deg, i) => {
              const bar = i % p.lengthBars;
              for (const pitch of chordForDegree(p.key, p.scale, deg).pitches) {
                notes.push({
                  laneIndex: PITCH_MAX - pitch,
                  pitch,
                  startStep: bar * STEPS_PER_BAR,
                  lengthSteps: STEPS_PER_BAR,
                  velocity: 90
                });
              }
            });
            return { ...t, notes };
          });
          return { project: p };
        })
    }),
    { limit: 100, partialize: (s) => ({ project: s.project }) }
  )
);

export const undo = () => useProjectStore.temporal.getState().undo();
export const redo = () => useProjectStore.temporal.getState().redo();
