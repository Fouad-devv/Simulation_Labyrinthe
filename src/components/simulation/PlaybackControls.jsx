import React, { useCallback, useMemo } from 'react';
import {
  Play, Pause, SkipBack, SkipForward, ChevronLeft, ChevronRight,
} from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import { Tooltip } from '../ui/Tooltip.jsx';
import { usePlaybackStore, SPEED_OPTIONS } from '../../store/playbackStore.js';
import { useSimulationStore } from '../../store/simulationStore.js';
import { useHotkeys } from '../../hooks/useHotkeys.js';

const PHASE_COLORS = {
  explore: '#4EA8DE',
  speedRun: '#2EC4B6',
  verify: '#FFB703',
  return: '#B388FF',
};

const SPEED_LABELS = {
  0.25: '×0.25',
  0.5: '×0.5',
  1: '×1',
  2: '×2',
  5: '×5',
  10: '×10',
  50: '×50',
  [Infinity]: 'Instantané',
};

/** Format seconds to mm:ss.cs (centiseconds) */
function formatTime(seconds) {
  if (!isFinite(seconds) || isNaN(seconds)) return '00:00.00';
  const mm = Math.floor(seconds / 60);
  const ss = Math.floor(seconds % 60);
  const cs = Math.floor((seconds % 1) * 100);
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function PlaybackControls() {
  const eventIdx = usePlaybackStore((s) => s.eventIdx);
  const playing = usePlaybackStore((s) => s.playing);
  const speed = usePlaybackStore((s) => s.speed);
  const setPlaying = usePlaybackStore((s) => s.setPlaying);
  const setSpeed = usePlaybackStore((s) => s.setSpeed);
  const step = usePlaybackStore((s) => s.step);
  const seek = usePlaybackStore((s) => s.seek);

  const timeline = useSimulationStore((s) => s.timeline);

  const totalEvents = timeline?.length ?? 0;
  const phases = useMemo(() => timeline?.getPhases() ?? [], [timeline]);

  // Current simulated time
  const currentTime = useMemo(() => {
    if (!timeline || totalEvents === 0) return 0;
    const idx = Math.min(eventIdx, totalEvents - 1);
    return timeline.events[idx]?.simTime ?? 0;
  }, [timeline, eventIdx, totalEvents]);

  const totalTime = useMemo(() => {
    if (!timeline || totalEvents === 0) return 0;
    return timeline.events[totalEvents - 1]?.simTime ?? 0;
  }, [timeline, totalEvents]);

  const handlePlayPause = useCallback(() => {
    if (totalEvents === 0) return;
    if (eventIdx >= totalEvents - 1 && !playing) {
      seek(0);
      setPlaying(true);
    } else {
      setPlaying(!playing);
    }
  }, [playing, totalEvents, eventIdx, setPlaying, seek]);

  const handleToStart = useCallback(() => { seek(0); setPlaying(false); }, [seek, setPlaying]);
  const handleToEnd = useCallback(() => { seek(totalEvents - 1); setPlaying(false); }, [seek, totalEvents, setPlaying]);

  const handleStepBack = useCallback(() => { step(-1); setPlaying(false); }, [step, setPlaying]);
  const handleStepForward = useCallback(() => { step(1); setPlaying(false); }, [step, setPlaying]);

  // Hotkeys
  useHotkeys([
    { key: ' ', handler: handlePlayPause },
    { key: 'ArrowLeft', handler: handleStepBack },
    { key: 'ArrowRight', handler: handleStepForward },
  ]);

  const pct = totalEvents > 1 ? (eventIdx / (totalEvents - 1)) * 100 : 0;

  // Handle click on timeline bar
  const handleTimelineClick = useCallback((e) => {
    if (totalEvents === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const newIdx = Math.round(relX * (totalEvents - 1));
    seek(Math.max(0, Math.min(totalEvents - 1, newIdx)));
  }, [totalEvents, seek]);

  const handlePhaseClick = useCallback((phase, e) => {
    e.stopPropagation();
    seek(phase.startIdx);
  }, [seek]);

  const noTimeline = totalEvents === 0;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        padding: '8px 16px 10px',
        background: 'var(--color-panel)',
        borderTop: '1px solid var(--color-border)',
      }}
    >
      {/* Timeline bar */}
      <div
        onClick={handleTimelineClick}
        style={{
          position: 'relative',
          height: '24px',
          cursor: noTimeline ? 'default' : 'pointer',
          userSelect: 'none',
        }}
      >
        {/* Background track */}
        <div
          style={{
            position: 'absolute',
            top: '50%',
            left: 0,
            right: 0,
            height: '6px',
            transform: 'translateY(-50%)',
            background: 'var(--color-panel-alt)',
            border: '1px solid var(--color-border)',
            borderRadius: '3px',
            overflow: 'hidden',
          }}
        >
          {/* Phase segments */}
          {phases.map((phase, i) => {
            if (!totalTime) return null;
            const startPct = (phase.startTime / totalTime) * 100;
            const widthPct = ((phase.endTime - phase.startTime) / totalTime) * 100;
            const color = PHASE_COLORS[phase.phase] ?? '#8A9BB5';
            return (
              <div
                key={i}
                onClick={(e) => handlePhaseClick(phase, e)}
                title={phase.name}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: `${startPct}%`,
                  width: `${widthPct}%`,
                  height: '100%',
                  background: color,
                  opacity: 0.6,
                  transition: 'opacity 150ms',
                  cursor: 'pointer',
                }}
                onMouseEnter={(e) => { e.target.style.opacity = 1; }}
                onMouseLeave={(e) => { e.target.style.opacity = 0.6; }}
              />
            );
          })}

          {/* Progress fill */}
          {!noTimeline && (
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: `${pct}%`,
                height: '100%',
                background: 'rgba(46,196,182,0.3)',
                pointerEvents: 'none',
              }}
            />
          )}
        </div>

        {/* Playhead */}
        {!noTimeline && (
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: `${pct}%`,
              transform: 'translate(-50%, -50%)',
              width: '10px',
              height: '10px',
              borderRadius: '50%',
              background: 'var(--color-cyan)',
              boxShadow: '0 0 6px rgba(46,196,182,0.6)',
              pointerEvents: 'none',
              transition: 'left 60ms linear',
            }}
          />
        )}

        {/* Phase legend */}
        {phases.length > 0 && (
          <div
            style={{
              position: 'absolute',
              right: 0,
              top: '-18px',
              display: 'flex',
              gap: '8px',
              pointerEvents: 'none',
            }}
          >
            {phases.map((phase, i) => (
              <span
                key={i}
                style={{
                  fontSize: '10px',
                  color: PHASE_COLORS[phase.phase] ?? '#8A9BB5',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '3px',
                }}
              >
                <span
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    background: PHASE_COLORS[phase.phase] ?? '#8A9BB5',
                    display: 'inline-block',
                  }}
                />
                {phase.name}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Controls row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        {/* Transport */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
          <Tooltip content="Aller au début">
            <Button variant="ghost" size="sm" onClick={handleToStart} disabled={noTimeline}>
              <SkipBack size={14} />
            </Button>
          </Tooltip>

          <Tooltip content="Reculer (←)">
            <Button variant="ghost" size="sm" onClick={handleStepBack} disabled={noTimeline}>
              <ChevronLeft size={16} />
            </Button>
          </Tooltip>

          <Tooltip content={playing ? 'Pause (Espace)' : 'Lecture (Espace)'}>
            <Button
              variant={playing ? 'primary' : 'secondary'}
              size="sm"
              onClick={handlePlayPause}
              disabled={noTimeline}
              style={{ minWidth: '36px' }}
            >
              {playing ? <Pause size={14} /> : <Play size={14} />}
            </Button>
          </Tooltip>

          <Tooltip content="Avancer (→)">
            <Button variant="ghost" size="sm" onClick={handleStepForward} disabled={noTimeline}>
              <ChevronRight size={16} />
            </Button>
          </Tooltip>

          <Tooltip content="Aller à la fin">
            <Button variant="ghost" size="sm" onClick={handleToEnd} disabled={noTimeline}>
              <SkipForward size={14} />
            </Button>
          </Tooltip>
        </div>

        {/* Time display */}
        <div
          style={{
            fontFamily: 'var(--font-mono)',
            fontVariantNumeric: 'tabular-nums',
            fontSize: '13px',
            color: noTimeline ? 'var(--color-text-muted)' : 'var(--color-text)',
            flexShrink: 0,
            minWidth: '100px',
          }}
        >
          {formatTime(currentTime)}
          <span style={{ color: 'var(--color-text-muted)', fontSize: '11px' }}>
            {' / '}{formatTime(totalTime)}
          </span>
        </div>

        {/* Spacer */}
        <div style={{ flex: 1 }} />

        {/* Speed buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '3px', flexShrink: 0 }}>
          <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginRight: '4px' }}>
            Vitesse
          </span>
          {SPEED_OPTIONS.map((s) => {
            const active = s === speed;
            const label = SPEED_LABELS[s] ?? `×${s}`;
            return (
              <button
                key={s}
                type="button"
                onClick={() => setSpeed(s)}
                style={{
                  padding: '3px 7px',
                  borderRadius: '5px',
                  border: `1px solid ${active ? 'var(--color-cyan)' : 'var(--color-border)'}`,
                  background: active ? 'rgba(46,196,182,0.15)' : 'transparent',
                  color: active ? 'var(--color-cyan)' : 'var(--color-text-muted)',
                  fontSize: '11px',
                  fontWeight: active ? 600 : 400,
                  cursor: 'pointer',
                  fontFamily: 'var(--font-mono)',
                  transition: 'all 120ms ease',
                  whiteSpace: 'nowrap',
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Event counter */}
      {!noTimeline && (
        <div
          style={{
            fontSize: '10px',
            color: 'var(--color-text-muted)',
            textAlign: 'right',
            marginTop: '-4px',
          }}
        >
          Événement {eventIdx + 1} / {totalEvents}
        </div>
      )}
    </div>
  );
}
