import React, { useEffect, useRef, useCallback } from 'react';
import { MazeRenderer } from '../../render/mazeRenderer.js';
import { useMazeStore } from '../../store/mazeStore.js';
import { useSimulationStore } from '../../store/simulationStore.js';
import { usePlaybackStore } from '../../store/playbackStore.js';
import { useSettingsStore } from '../../store/settingsStore.js';
import { useAnimationFrame } from '../../hooks/useAnimationFrame.js';
import { useResizeObserver } from '../../hooks/useResizeObserver.js';
import { goalCells } from '../../engine/constants.js';

const HEADING_N = 1;

const PHASE_NAME_COLORS = {
  'Exploration':   '#FFB703',
  'Retour':        '#4EA8DE',
  'Vérification':  '#B388FF',
  'Course rapide': '#2EC4B6',
};

function formatTime(seconds) {
  if (seconds == null || isNaN(seconds)) return '00:00.00';
  const totalCs = Math.round(seconds * 100);
  const cs      = totalCs % 100;
  const totalSec = Math.floor(totalCs / 100);
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60);
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function PresentationMode() {
  const canvasRef          = useRef(null);
  const rendererRef        = useRef(null);
  const playbackSimTimeRef = useRef(0);

  const [containerRef, { width, height }] = useResizeObserver();

  const maze        = useMazeStore((s) => s.maze);
  const timeline    = useSimulationStore((s) => s.timeline);
  const results     = useSimulationStore((s) => s.results);
  const eventIdx    = usePlaybackStore((s) => s.eventIdx);
  const playing     = usePlaybackStore((s) => s.playing);
  const setPlaying  = usePlaybackStore((s) => s.setPlaying);
  const setEventIdx = usePlaybackStore((s) => s.setEventIdx);
  const speed       = usePlaybackStore((s) => s.speed);
  const setPresentationMode = useSettingsStore((s) => s.setPresentationMode);

  // ---- Keyboard shortcuts ----
  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'Escape' || e.key === 'f' || e.key === 'F') {
        setPresentationMode(false);
      } else if (e.key === ' ') {
        e.preventDefault();
        const { playing: p, setPlaying: sp } = usePlaybackStore.getState();
        sp(!p);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [setPresentationMode]);

  // ---- Init renderer ----
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || rendererRef.current) return;
    rendererRef.current = new MazeRenderer(canvas, window.devicePixelRatio || 1);
  }, []);

  // ---- Resize ----
  useEffect(() => {
    if (!rendererRef.current || !width || !height) return;
    rendererRef.current.resize(width, height);
  }, [width, height]);

  // ---- Sync simTime from eventIdx when user seeks (not playing) ----
  useEffect(() => {
    if (playing) return;
    const events = timeline?.events;
    if (events?.[eventIdx] != null) {
      playbackSimTimeRef.current = events[eventIdx].simTime;
    }
  }, [eventIdx, timeline, playing]);

  // ---- Build render state from stateAt + event scan (mirrors MazeCanvas) ----
  const buildRenderState = useCallback(() => {
    const renderer = rendererRef.current;
    if (!renderer || !maze) return null;

    const goals = goalCells(maze.size);

    if (!timeline || timeline.length === 0) {
      return {
        maze,
        knownCells: null,
        robotX: 0, robotY: 0, robotHeading: HEADING_N,
        visitCount: null, floodDist: null,
        showFloodValues: false,
        planPath: null, planExpanded: null,
        phaseTrails: [],
        goalCells: goals,
        camera: { offsetX: 0, offsetY: 0, zoom: 1 },
      };
    }

    const events = timeline.events;
    const idx    = Math.min(eventIdx, events.length - 1);

    const st = timeline.stateAt(idx);
    let robotX       = st.robot.x;
    let robotY       = st.robot.y;
    let robotHeading = st.robot.heading;

    // Smooth interpolation during runSegment
    const curEv = events[idx];
    if (curEv?.type === 'runSegment') {
      const prevSimTime  = idx > 0 ? events[idx - 1].simTime : 0;
      const segDuration  = curEv.simTime - prevSimTime;
      if (segDuration > 0) {
        const fraction = Math.max(0, Math.min(1,
          (playbackSimTimeRef.current - prevSimTime) / segDuration,
        ));
        robotX = curEv.data.x1 + fraction * (curEv.data.x2 - curEv.data.x1);
        robotY = curEv.data.y1 + fraction * (curEv.data.y2 - curEv.data.y1);
      } else {
        robotX = curEv.data.x2;
        robotY = curEv.data.y2;
      }
      robotHeading = curEv.data.heading;
    }

    // Scan events for visit counts, trails, and planning state
    const visitCount     = new Array(maze.size * maze.size).fill(0);
    const phaseTrails    = [];
    let planPath         = null;
    let planExpandedSet  = null;
    let speedRunStarted  = false;
    let currentPhase     = null;
    let currentPhaseColor = null;
    let currentTrail     = [];

    for (let i = 0; i <= idx; i++) {
      const ev = events[i];
      switch (ev.type) {
        case 'move':
          visitCount[ev.data.y * maze.size + ev.data.x]++;
          if (currentPhase != null) currentTrail.push([ev.data.x, ev.data.y]);
          break;
        case 'runSegment':
          if (currentPhase != null) {
            if (currentTrail.length === 0) currentTrail.push([ev.data.x1, ev.data.y1]);
            currentTrail.push([ev.data.x2, ev.data.y2]);
          }
          break;
        case 'planExpand':
          if (!planExpandedSet) planExpandedSet = new Set();
          planExpandedSet.add(ev.data.y * maze.size + ev.data.x);
          break;
        case 'pathFound':
          planPath = ev.data.path;
          planExpandedSet = null;
          break;
        case 'phaseStart':
          currentPhase      = ev.data.phase;
          currentPhaseColor = PHASE_NAME_COLORS[ev.data.name] ?? '#8A9BB5';
          currentTrail      = [];
          if (ev.data.phase === 5) speedRunStarted = true;
          break;
        case 'phaseEnd':
          if (currentPhase != null && currentTrail.length > 0) {
            phaseTrails.push({ phase: currentPhase, color: currentPhaseColor, cells: [...currentTrail] });
          }
          currentPhase  = null;
          currentTrail  = [];
          break;
        default: break;
      }
    }
    if (currentPhase != null && currentTrail.length > 0) {
      phaseTrails.push({ phase: currentPhase, color: currentPhaseColor, cells: [...currentTrail] });
    }

    // Fade exploration/return/verification trails once speed run begins
    const displayTrails = speedRunStarted
      ? phaseTrails.map(t => t.phase < 5 ? { ...t, opacity: 0.2 } : t)
      : phaseTrails;

    // Progressive speed-run path: only the traversed portion
    let displayPath = planPath;
    if (speedRunStarted && planPath) {
      const runSegs = [];
      for (let i = 0; i <= idx; i++) {
        if (events[i].type === 'runSegment') runSegs.push(events[i]);
      }
      if (runSegs.length > 0) {
        const pts = [[runSegs[0].data.x1, runSegs[0].data.y1]];
        const isMidSeg = curEv?.type === 'runSegment';
        for (let si = 0; si < runSegs.length; si++) {
          const seg    = runSegs[si];
          const isLast = si === runSegs.length - 1;
          if (isLast && isMidSeg) {
            pts.push([robotX, robotY]);
          } else {
            pts.push([seg.data.x2, seg.data.y2]);
          }
        }
        displayPath = pts;
      }
    }

    return {
      maze,
      knownCells:     st.known,
      robotX, robotY, robotHeading,
      visitCount,
      floodDist:      st.flood,
      showFloodValues: false,
      planPath:       displayPath,
      planExpanded:   planExpandedSet,
      phaseTrails:    displayTrails,
      goalCells:      goals,
      camera:         { offsetX: 0, offsetY: 0, zoom: 1 },
    };
  }, [maze, timeline, eventIdx]);

  // ---- Animation frame: advance simTime + render ----
  const renderFrame = useCallback((dt) => {
    const renderer = rendererRef.current;
    if (!renderer) return;

    if (playing && timeline && timeline.length > 0) {
      const events       = timeline.events;
      const totalSimTime = timeline.currentSimTime;

      playbackSimTimeRef.current = Math.min(
        playbackSimTimeRef.current + (dt / 1000) * speed,
        totalSimTime,
      );

      // Binary-search: last event whose simTime ≤ playbackSimTime
      let lo = 0, hi = events.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (events[mid].simTime <= playbackSimTimeRef.current) lo = mid;
        else hi = mid - 1;
      }
      setEventIdx(lo);

      if (playbackSimTimeRef.current >= totalSimTime) setPlaying(false);
    }

    const state = buildRenderState();
    if (state) renderer.render(state);
  }, [playing, timeline, speed, buildRenderState, setEventIdx, setPlaying]);

  const [startRaf, stopRaf] = useAnimationFrame(renderFrame);

  useEffect(() => {
    startRaf();
    return stopRaf;
  }, [startRaf, stopRaf]);

  // ---- HUD data (derived synchronously from current React state) ----
  let hudPhase = null;
  let hudTime  = 0;
  if (timeline?.events?.length && eventIdx >= 0) {
    const idx = Math.min(eventIdx, timeline.events.length - 1);
    hudTime = timeline.events[idx]?.simTime ?? 0;
    for (let i = idx; i >= 0; i--) {
      const e = timeline.events[i];
      if (e.type === 'phaseStart') { hudPhase = e.data?.name ?? null; break; }
      if (e.type === 'phaseEnd')   { break; } // between phases
    }
  }

  const totalTime = results?.totalSimTime ?? timeline?.currentSimTime ?? 0;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: '#000',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '16px',
      }}
    >
      {/* Label */}
      <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.3)', letterSpacing: '0.15em', textTransform: 'uppercase', fontWeight: 500 }}>
        MicroMouse Lab
      </div>

      {/* Canvas */}
      <div
        ref={containerRef}
        style={{
          width: '90vmin',
          height: '90vmin',
          borderRadius: '8px',
          overflow: 'hidden',
          border: '1px solid rgba(46,196,182,0.2)',
        }}
      >
        <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%' }} />
      </div>

      {/* HUD */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        {hudPhase && (
          <div style={{ fontSize: '20px', fontWeight: 700, color: PHASE_NAME_COLORS[hudPhase] ?? 'var(--color-cyan)', letterSpacing: '0.05em' }}>
            {hudPhase}
          </div>
        )}

        <div style={{ fontSize: '36px', fontWeight: 700, fontFamily: 'var(--font-mono)', color: '#fff', letterSpacing: '0.05em' }}>
          {formatTime(hudTime)}
        </div>

        {/* Progress bar */}
        {totalTime > 0 && (
          <div style={{ width: '300px', height: '4px', background: 'rgba(255,255,255,0.1)', borderRadius: '2px', overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                width: `${Math.min(100, (hudTime / totalTime) * 100)}%`,
                background: 'var(--color-cyan)',
                borderRadius: '2px',
                transition: 'width 100ms linear',
              }}
            />
          </div>
        )}

        <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.3)', display: 'flex', gap: '12px' }}>
          <span>
            <kbd style={{ background: 'rgba(255,255,255,0.1)', borderRadius: '3px', padding: '1px 5px', fontFamily: 'var(--font-mono)', fontSize: '11px' }}>Espace</kbd>
            {' '}lecture/pause
          </span>
          <span>
            <kbd style={{ background: 'rgba(255,255,255,0.1)', borderRadius: '3px', padding: '1px 5px', fontFamily: 'var(--font-mono)', fontSize: '11px' }}>F</kbd>
            {' '}ou{' '}
            <kbd style={{ background: 'rgba(255,255,255,0.1)', borderRadius: '3px', padding: '1px 5px', fontFamily: 'var(--font-mono)', fontSize: '11px' }}>Échap</kbd>
            {' '}pour quitter
          </span>
        </div>
      </div>
    </div>
  );
}
