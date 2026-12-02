import React, { useRef, useEffect, useCallback, useState } from 'react';
import { MazeRenderer, computeLayout } from '../../render/mazeRenderer.js';
import { hitTestWall } from '../../render/editorHitTest.js';
import { useMazeStore } from '../../store/mazeStore.js';
import { useSimulationStore } from '../../store/simulationStore.js';
import { usePlaybackStore } from '../../store/playbackStore.js';
import { useSettingsStore } from '../../store/settingsStore.js';
import { useAnimationFrame } from '../../hooks/useAnimationFrame.js';
import { useResizeObserver } from '../../hooks/useResizeObserver.js';
import { goalCells } from '../../engine/constants.js';

const HEADING_N = 1;

// Phase name → trail colour
const PHASE_NAME_COLORS = {
  'Exploration':  '#FFB703',
  'Retour':       '#4EA8DE',
  'Vérification': '#B388FF',
  'Course rapide':'#2EC4B6',
};

/**
 * @param {{
 *   useKnowledge?: boolean,
 *   useReal?: boolean,
 *   label?: string,
 * }} props
 */
export function MazeCanvas({ useKnowledge = false, useReal = false, label }) {
  const canvasRef      = useRef(null);
  const rendererRef    = useRef(null);
  const cameraRef      = useRef({ offsetX: 0, offsetY: 0, zoom: 1 });
  const dragRef        = useRef(null);
  const hoverWallRef   = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  // Tracks simulated time for smooth, simTime-based playback
  const playbackSimTimeRef = useRef(0);

  const [containerRef, { width, height }] = useResizeObserver();

  const maze            = useMazeStore((s) => s.maze);
  const mazeSource      = useMazeStore((s) => s.mazeSource);
  const toggleWall      = useMazeStore((s) => s.toggleWall);
  const editorMode      = mazeSource === 'editor';
  const timeline        = useSimulationStore((s) => s.timeline);
  const eventIdx        = usePlaybackStore((s) => s.eventIdx);
  const playing         = usePlaybackStore((s) => s.playing);
  const setEventIdx     = usePlaybackStore((s) => s.setEventIdx);
  const setPlaying      = usePlaybackStore((s) => s.setPlaying);
  const speed           = usePlaybackStore((s) => s.speed);
  const showFloodValues = useSettingsStore((s) => s.showFloodValues);
  const showRealMaze    = useSettingsStore((s) => s.showRealMaze);

  // ---- Initialise renderer ----
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!rendererRef.current) {
      rendererRef.current = new MazeRenderer(canvas, window.devicePixelRatio || 1);
    }
  }, []);

  // ---- Handle resize ----
  useEffect(() => {
    if (!rendererRef.current || !width || !height) return;
    rendererRef.current.resize(width, height);
  }, [width, height]);

  // ---- Sync simTime from eventIdx when user seeks (while NOT playing) ----
  useEffect(() => {
    if (playing) return;
    const events = timeline?.events;
    if (events?.[eventIdx] != null) {
      playbackSimTimeRef.current = events[eventIdx].simTime;
    }
  }, [eventIdx, timeline, playing]);

  // ---- Build render state from stateAt + targeted event scan ----
  const buildRenderState = useCallback(() => {
    const renderer = rendererRef.current;
    if (!renderer || !maze) return null;

    const shouldShowReal = useReal || showRealMaze || !timeline;
    const goals = goalCells(maze.size);

    if (!timeline || timeline.length === 0) {
      return {
        maze,
        knownCells: null,
        robotX: 0, robotY: 0, robotHeading: HEADING_N,
        visitCount: null, floodDist: null,
        showFloodValues,
        planPath: null, planExpanded: null,
        phaseTrails: [],
        goalCells: goals,
        camera: cameraRef.current,
        hoverWall: hoverWallRef.current,
      };
    }

    const events = timeline.events;
    const idx    = Math.min(eventIdx, events.length - 1);

    // --- Robot state from stateAt (walls, known, flood) ---
    const st = timeline.stateAt(idx);
    let robotX       = st.robot.x;
    let robotY       = st.robot.y;
    let robotHeading = st.robot.heading;

    // Smooth interpolation while traversing a runSegment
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

    // knownCells: use robot's visited-cell map to dim unvisited walls
    const knownCells = (shouldShowReal && !useKnowledge) ? null : st.known;

    // --- Scan events for visit counts, trails, planning state ---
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
          planExpandedSet = null; // clear expand overlay once path is found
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
        default:
          break;
      }
    }
    // In-progress trail
    if (currentPhase != null && currentTrail.length > 0) {
      phaseTrails.push({ phase: currentPhase, color: currentPhaseColor, cells: [...currentTrail] });
    }

    // Fade exploration/return/verification trails once speed run begins
    const displayTrails = speedRunStarted
      ? phaseTrails.map(t => t.phase < 5 ? { ...t, opacity: 0.2 } : t)
      : phaseTrails;

    // --- Progressive speed-run path: draw only the traversed portion ---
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
            pts.push([robotX, robotY]); // interpolated current position
          } else {
            pts.push([seg.data.x2, seg.data.y2]);
          }
        }
        displayPath = pts;
      }
    }

    return {
      maze,
      knownCells,
      robotX, robotY, robotHeading,
      visitCount,
      floodDist:      st.flood,
      showFloodValues,
      planPath:       displayPath,
      planExpanded:   planExpandedSet,
      phaseTrails:    displayTrails,
      goalCells:      goals,
      camera:         cameraRef.current,
      hoverWall:      hoverWallRef.current,
    };
  }, [maze, timeline, eventIdx, showFloodValues, showRealMaze, useKnowledge, useReal]);

  // ---- Advance playback at simTime rate: ×1 speed = 1 s real → 1 s simulated ----
  const renderFrame = useCallback((dt) => {
    const renderer = rendererRef.current;
    if (!renderer) return;

    if (playing && timeline && timeline.length > 0) {
      const events       = timeline.events;
      const totalSimTime = timeline.currentSimTime;

      // Advance simulated time proportional to real elapsed time × speed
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

  // ---- Mouse wheel zoom ----
  const handleWheel = useCallback((e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    cameraRef.current = {
      ...cameraRef.current,
      zoom: Math.max(0.3, Math.min(8, cameraRef.current.zoom * factor)),
    };
  }, []);

  // ---- Mouse pan + editor wall-toggle ----
  const handleMouseDown = useCallback((e) => {
    if (e.button === 0) {
      dragRef.current = { startX: e.clientX, startY: e.clientY, cam: { ...cameraRef.current } };
      setIsDragging(true);
    }
  }, []);

  const handleMouseMove = useCallback((e) => {
    // Pan on drag (all modes)
    if (dragRef.current) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      cameraRef.current = {
        ...dragRef.current.cam,
        offsetX: dragRef.current.cam.offsetX + dx,
        offsetY: dragRef.current.cam.offsetY + dy,
      };
    }
    // Update hovered wall in editor mode
    if (editorMode && maze && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const { cell, baseX, baseY } = computeLayout(rect.width, rect.height, maze.size, cameraRef.current);
      hoverWallRef.current = hitTestWall(
        e.clientX - rect.left,
        e.clientY - rect.top,
        { baseX, baseY, cell, size: maze.size },
      );
    } else if (!editorMode) {
      hoverWallRef.current = null;
    }
  }, [editorMode, maze]);

  // Click (no drag) in editor mode → toggle wall
  const handleMouseUp = useCallback((e) => {
    if (editorMode && dragRef.current) {
      const moved = Math.hypot(
        e.clientX - dragRef.current.startX,
        e.clientY - dragRef.current.startY,
      );
      if (moved <= 5 && hoverWallRef.current) {
        const { x, y, dir } = hoverWallRef.current;
        toggleWall(x, y, dir);
      }
    }
    dragRef.current = null;
    setIsDragging(false);
  }, [editorMode, toggleWall]);

  const handleMouseLeave = useCallback(() => {
    dragRef.current = null;
    setIsDragging(false);
    hoverWallRef.current = null;
  }, []);

  const handleDoubleClick = useCallback(() => {
    cameraRef.current = { offsetX: 0, offsetY: 0, zoom: 1 };
  }, []);

  return (
    <div
      ref={containerRef}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        cursor: isDragging ? 'grabbing' : (editorMode ? 'crosshair' : 'grab'),
      }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseLeave}
      onDoubleClick={handleDoubleClick}
    >
      <canvas
        ref={canvasRef}
        onWheel={handleWheel}
        style={{ display: 'block', width: '100%', height: '100%' }}
      />

      {label && (
        <div
          style={{
            position: 'absolute',
            top: '10px',
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'rgba(15,22,38,0.85)',
            border: '1px solid var(--color-border)',
            borderRadius: '6px',
            padding: '3px 10px',
            fontSize: '11px',
            fontWeight: 600,
            color: 'var(--color-text-muted)',
            pointerEvents: 'none',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
          }}
        >
          {label}
        </div>
      )}

      <div
        style={{
          position: 'absolute',
          bottom: '8px',
          right: '8px',
          fontSize: '10px',
          color: 'var(--color-text-muted)',
          opacity: 0.5,
          pointerEvents: 'none',
        }}
      >
        Double-clic pour recentrer
      </div>
    </div>
  );
}
