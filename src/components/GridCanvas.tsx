import { useEffect, useRef } from 'react';
import { Track, Project, DRUM_KIT, PITCH_MAX, PITCH_MIN, STEPS_PER_BAR, totalSteps } from '../types';
import { pitchName } from '../music/theory';
import { useProjectStore } from '../state/projectStore';
import { useUiStore } from '../state/uiStore';
import { audition, currentStep } from '../audio/engine';

const CELL_W = 30;
const isBlackKey = (midi: number) => [1, 3, 6, 8, 10].includes(midi % 12);

export function GridCanvas({ track, project }: { track: Track; project: Project }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ visited: Set<string> } | null>(null);
  const { toggleStep, removeChordAt } = useProjectStore.getState();

  const isDrum = track.type === 'drum';
  const isChord = track.type === 'chord';
  const rows = isDrum ? DRUM_KIT.length : PITCH_MAX - PITCH_MIN + 1;
  const cellH = isDrum ? 44 : 20;
  const steps = totalSteps(project);
  const width = steps * CELL_W;
  const height = rows * cellH;

  // rAF render loop — playhead moves without React re-renders
  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    let raf = 0;
    const draw = () => {
      const p = useProjectStore.getState().project;
      const t = p.tracks.find((x) => x.id === track.id);
      const sel = useUiStore.getState().selectedBar;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      // row + bar shading
      for (let r = 0; r < rows; r++) {
        const y = r * cellH;
        const black = !isDrum && isBlackKey(PITCH_MAX - r);
        ctx.fillStyle = black ? '#15151d' : '#1a1a24';
        ctx.fillRect(0, y, width, cellH);
      }
      for (let bar = 0; bar < p.lengthBars; bar++) {
        if (bar % 2 === 1) {
          ctx.fillStyle = 'rgba(255,255,255,0.02)';
          ctx.fillRect(bar * STEPS_PER_BAR * CELL_W, 0, STEPS_PER_BAR * CELL_W, height);
        }
        if (isChord && bar === sel) {
          ctx.fillStyle = 'rgba(124,92,246,0.12)';
          ctx.fillRect(bar * STEPS_PER_BAR * CELL_W, 0, STEPS_PER_BAR * CELL_W, height);
        }
      }
      // grid lines
      for (let s = 0; s <= steps; s++) {
        ctx.strokeStyle = s % 16 === 0 ? '#3d3d52' : s % 4 === 0 ? '#2b2b3a' : '#22222e';
        ctx.beginPath();
        ctx.moveTo(s * CELL_W + 0.5, 0);
        ctx.lineTo(s * CELL_W + 0.5, height);
        ctx.stroke();
      }
      for (let r = 0; r <= rows; r++) {
        ctx.strokeStyle = '#22222e';
        ctx.beginPath();
        ctx.moveTo(0, r * cellH + 0.5);
        ctx.lineTo(width, r * cellH + 0.5);
        ctx.stroke();
      }
      // notes
      if (t) {
        for (const n of t.notes) {
          const x = n.startStep * CELL_W;
          const y = n.laneIndex * cellH;
          ctx.fillStyle = t.color;
          ctx.globalAlpha = 0.45 + (n.velocity / 127) * 0.55;
          const w = n.lengthSteps * CELL_W - 4;
          ctx.beginPath();
          ctx.roundRect(x + 2, y + 2, w, cellH - 4, 5);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
      // playhead
      const cur = currentStep(p);
      if (cur >= 0 && cur < steps) {
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(cur * CELL_W, 0, CELL_W, height);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [track.id, width, height, rows, cellH, isDrum, isChord, steps]);

  const cellAt = (e: React.PointerEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const step = Math.floor((e.clientX - rect.left) / CELL_W);
    const lane = Math.floor((e.clientY - rect.top) / cellH);
    return { step: Math.max(0, Math.min(steps - 1, step)), lane: Math.max(0, Math.min(rows - 1, lane)) };
  };

  const applyCell = (step: number, lane: number) => {
    const key = `${lane}:${step}`;
    if (drag.current?.visited.has(key)) return;
    drag.current?.visited.add(key);
    const pitch = isDrum ? undefined : PITCH_MAX - lane;
    const had = track.notes.some((n) => n.laneIndex === lane && n.startStep === step);
    toggleStep(track.id, lane, step, pitch);
    if (!had) audition(track, isDrum ? lane : pitch!);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const { step, lane } = cellAt(e);
    if (isChord) {
      const bar = Math.floor(step / STEPS_PER_BAR);
      const hasChord = track.notes.some((n) => n.startStep >= bar * STEPS_PER_BAR && n.startStep < (bar + 1) * STEPS_PER_BAR);
      if (hasChord) removeChordAt(track.id, bar);
      useUiStore.getState().set({ selectedBar: bar });
      return;
    }
    drag.current = { visited: new Set() };
    canvasRef.current!.setPointerCapture(e.pointerId);
    applyCell(step, lane);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const { step, lane } = cellAt(e);
    applyCell(step, lane);
  };
  const endDrag = () => (drag.current = null);

  const labels = isDrum
    ? DRUM_KIT.map((l) => l.name)
    : Array.from({ length: rows }, (_, r) => {
        const midi = PITCH_MAX - r;
        return midi % 12 === 0 ? pitchName(midi) : '';
      });

  return (
    <div className="grid-scroll">
      <div className="grid-inner" style={{ height }}>
        <div className="grid-labels">
          {labels.map((name, r) => (
            <div key={r} className="grid-label" style={{ height: cellH, fontSize: isDrum ? 13 : 10 }}>
              {name}
            </div>
          ))}
        </div>
        <canvas
          ref={canvasRef}
          style={{ width, height, touchAction: 'none' }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        />
      </div>
      {isChord && (
        <p className="grid-hint">
          Tap a bar to select it, then pick a chord on the right. Tap a placed chord to remove it.
        </p>
      )}
    </div>
  );
}
