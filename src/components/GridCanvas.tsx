import { useEffect, useRef } from 'react';
import { Track, Project, DRUM_KIT, PITCH_MAX, PITCH_MIN, STEPS_PER_BAR, totalSteps } from '../types';
import { pitchName } from '../music/theory';
import { useProjectStore } from '../state/projectStore';
import { useUiStore } from '../state/uiStore';
import { audition, currentStep } from '../audio/engine';
import { GRID_COLORS } from '../theme';

const isBlackKey = (midi: number) => [1, 3, 6, 8, 10].includes(midi % 12);
const LABEL_W = 76;

interface DragState {
  visited: Set<string>;
  mode: 'add' | 'remove';
  pendingRemove: { lane: number; step: number } | null;
  lpTimer: number | null;
  moved: boolean;
}

export function GridCanvas({ track, project }: { track: Track; project: Project }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const drag = useRef<DragState | null>(null);
  const { toggleStep, removeChordAt, cycleVelocity } = useProjectStore.getState();
  const cellW = useUiStore((s) => s.cellW);
  const follow = useUiStore((s) => s.follow);

  const isDrum = track.type === 'drum';
  const isChord = track.type === 'chord';
  const rows = isDrum ? DRUM_KIT.length : PITCH_MAX - PITCH_MIN + 1;
  const cellH = isDrum ? 46 : 20;
  const steps = totalSteps(project);
  const width = steps * cellW;
  const height = rows * cellH;

  // rAF render loop — playhead + follow-scroll without React re-renders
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
      const ui = useUiStore.getState();
      const c = GRID_COLORS[ui.theme];
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      // ground rows, darker "black key" rows, alternating bar tint
      for (let r = 0; r < rows; r++) {
        const black = !isDrum && isBlackKey(PITCH_MAX - r);
        ctx.fillStyle = black ? c.rowAlt : c.row;
        ctx.fillRect(0, r * cellH, width, cellH);
      }
      for (let bar = 0; bar < p.lengthBars; bar++) {
        if (bar % 2 === 1) {
          ctx.fillStyle = c.barTint;
          ctx.fillRect(bar * STEPS_PER_BAR * cellW, 0, STEPS_PER_BAR * cellW, height);
        }
        if (isChord && bar === ui.selectedBar) {
          ctx.fillStyle = c.selBar;
          ctx.fillRect(bar * STEPS_PER_BAR * cellW, 0, STEPS_PER_BAR * cellW, height);
        }
      }
      for (let s = 0; s <= steps; s++) {
        ctx.strokeStyle = s % 16 === 0 ? c.lineBar : s % 4 === 0 ? c.lineBeat : c.line;
        ctx.lineWidth = s % 16 === 0 ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(s * cellW + 0.5, 0);
        ctx.lineTo(s * cellW + 0.5, height);
        ctx.stroke();
      }
      ctx.lineWidth = 1;
      for (let r = 0; r <= rows; r++) {
        ctx.strokeStyle = c.line;
        ctx.beginPath();
        ctx.moveTo(0, r * cellH + 0.5);
        ctx.lineTo(width, r * cellH + 0.5);
        ctx.stroke();
      }
      // notes: theme blocks, darker with velocity, accent tick when hot
      if (t) {
        for (const n of t.notes) {
          const x = n.startStep * cellW;
          const y = n.laneIndex * cellH;
          const w = n.lengthSteps * cellW - 4;
          ctx.fillStyle = c.note;
          ctx.globalAlpha = 0.45 + (n.velocity / 127) * 0.55;
          ctx.beginPath();
          ctx.roundRect(x + 2, y + 2, w, cellH - 4, 3);
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.strokeStyle = c.noteStroke;
          ctx.strokeRect(x + 2.5, y + 2.5, w - 1, cellH - 5);
          if (n.velocity >= 112) {
            ctx.fillStyle = c.accent;
            ctx.fillRect(x + 4, y + 4, 4, cellH - 8);
          }
        }
      }
      // playhead hairline
      const cur = currentStep(p);
      if (cur >= 0 && cur < steps) {
        ctx.fillStyle = c.selBar;
        ctx.fillRect(cur * cellW, 0, cellW, height);
        ctx.fillStyle = c.playhead;
        ctx.fillRect(cur * cellW - 1, 0, 2, height);
        if (ui.playing && ui.follow && scrollRef.current && !drag.current) {
          const sc = scrollRef.current;
          const x = cur * cellW + LABEL_W;
          if (x < sc.scrollLeft + LABEL_W + 20 || x > sc.scrollLeft + sc.clientWidth - 60) {
            sc.scrollLeft = Math.max(0, x - sc.clientWidth * 0.3);
          }
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [track.id, width, height, rows, cellH, cellW, isDrum, isChord, steps]);

  const cellAt = (e: React.PointerEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const step = Math.floor((e.clientX - rect.left) / cellW);
    const lane = Math.floor((e.clientY - rect.top) / cellH);
    return { step: Math.max(0, Math.min(steps - 1, step)), lane: Math.max(0, Math.min(rows - 1, lane)) };
  };

  const hasNote = (lane: number, step: number) => track.notes.some((n) => n.laneIndex === lane && n.startStep === step);

  const paintCell = (step: number, lane: number) => {
    const d = drag.current!;
    const key = `${lane}:${step}`;
    if (d.visited.has(key)) return;
    d.visited.add(key);
    const present = useProjectStore
      .getState()
      .project.tracks.find((t) => t.id === track.id)
      ?.notes.some((n) => n.laneIndex === lane && n.startStep === step);
    if (d.mode === 'add' && !present) {
      const pitch = isDrum ? undefined : PITCH_MAX - lane;
      toggleStep(track.id, lane, step, pitch);
      audition(track, isDrum ? lane : pitch!);
    } else if (d.mode === 'remove' && present) {
      toggleStep(track.id, lane, step);
    }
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
    canvasRef.current!.setPointerCapture(e.pointerId);
    const present = hasNote(lane, step);
    const d: DragState = {
      visited: new Set(),
      mode: present ? 'remove' : 'add',
      pendingRemove: present ? { lane, step } : null,
      lpTimer: null,
      moved: false
    };
    drag.current = d;
    if (present) {
      // hold to cycle velocity instead of deleting
      d.lpTimer = window.setTimeout(() => {
        if (drag.current === d && !d.moved) {
          cycleVelocity(track.id, lane, step);
          d.pendingRemove = null;
          d.lpTimer = window.setTimeout(function again() {
            if (drag.current === d && !d.moved) {
              cycleVelocity(track.id, lane, step);
              d.lpTimer = window.setTimeout(again, 450);
            }
          }, 450);
        }
      }, 380);
    } else {
      paintCell(step, lane);
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const { step, lane } = cellAt(e);
    if (d.pendingRemove && (step !== d.pendingRemove.step || lane !== d.pendingRemove.lane)) {
      d.moved = true;
      if (d.lpTimer) clearTimeout(d.lpTimer);
      paintCell(d.pendingRemove.step, d.pendingRemove.lane);
      d.pendingRemove = null;
    }
    if (!d.pendingRemove && (d.moved || d.mode === 'add')) {
      d.moved = d.moved || d.visited.size > 0;
      paintCell(step, lane);
    }
  };
  const endDrag = () => {
    const d = drag.current;
    if (!d) return;
    if (d.lpTimer) clearTimeout(d.lpTimer);
    if (d.pendingRemove) paintCell(d.pendingRemove.step, d.pendingRemove.lane);
    drag.current = null;
  };

  const labels = isDrum
    ? DRUM_KIT.map((l) => l.name)
    : Array.from({ length: rows }, (_, r) => {
        const midi = PITCH_MAX - r;
        return midi % 12 === 0 ? pitchName(midi) : '';
      });

  const jumpToBar = (bar: number) => {
    scrollRef.current?.scrollTo({ left: bar * STEPS_PER_BAR * cellW, behavior: 'smooth' });
    if (isChord) useUiStore.getState().set({ selectedBar: bar });
  };

  return (
    <div className="grid-shell">
      <div className="grid-toolbar">
        <div className="bar-jump">
          {Array.from({ length: project.lengthBars }, (_, b) => (
            <button key={b} className="bar-btn" onClick={() => jumpToBar(b)}>
              {b + 1}
            </button>
          ))}
        </div>
        <span className="spacer" />
        <button className={`chip ${follow ? 'on' : ''}`} onClick={() => useUiStore.getState().set({ follow: !follow })}>
          Follow
        </button>
        <div className="zoom">
          <button onClick={() => useUiStore.getState().set({ cellW: Math.max(18, cellW - 6) })}>−</button>
          <span className="knob-label">Zoom</span>
          <button onClick={() => useUiStore.getState().set({ cellW: Math.min(54, cellW + 6) })}>+</button>
        </div>
      </div>
      <div className="grid-scroll" ref={scrollRef}>
        <div className="ruler" style={{ width: width + LABEL_W }}>
          <div className="ruler-corner" style={{ width: LABEL_W }} />
          {Array.from({ length: project.lengthBars }, (_, b) => (
            <div key={b} className="ruler-bar" style={{ width: STEPS_PER_BAR * cellW }} onClick={() => jumpToBar(b)}>
              <span>{b + 1}</span>
              <i /><i /><i />
            </div>
          ))}
        </div>
        <div className="grid-inner" style={{ height }}>
          <div className="grid-labels" style={{ width: LABEL_W }}>
            {labels.map((name, r) => (
              <div key={r} className="grid-label" style={{ height: cellH, fontSize: isDrum ? 11 : 9 }}>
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
      </div>
      <p className="grid-hint">
        {isChord
          ? 'Tap a bar to select it, then pick a chord on the right. Tap a placed chord to remove it.'
          : 'Tap to add, tap again to remove, drag to paint. Hold a note to cycle its velocity (red tick = accent).'}
      </p>
    </div>
  );
}
