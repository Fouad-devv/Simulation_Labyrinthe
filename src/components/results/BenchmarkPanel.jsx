import React, { useState, useRef, useCallback } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Button } from '../ui/Button.jsx';
import { generateMaze } from '../../engine/generators/index.js';
import { runSimulation } from '../../engine/simulation/runSimulation.js';

const N_OPTIONS = [50, 100, 300, 500, 1000];
const BATCH_SIZE = 10;

function downloadCsv(benchResults) {
  const header = 'seed,success,totalTime,exploredCells,pathLength\n';
  const rows = benchResults
    .map((r) => `${r.seed},${r.success ? 1 : 0},${r.totalTime.toFixed(4)},${r.exploredCells},${r.pathLength}`)
    .join('\n');
  const blob = new Blob([header + rows], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'benchmark.csv';
  a.click();
  URL.revokeObjectURL(url);
}

function buildHistogramData(benchResults, buckets = 15) {
  const times = benchResults.filter((r) => r.success).map((r) => r.totalTime);
  if (times.length === 0) return [];
  const min = Math.min(...times);
  const max = Math.max(...times);
  if (min === max) return [{ label: min.toFixed(1), count: times.length }];
  const step = (max - min) / buckets;
  const counts = Array(buckets).fill(0);
  for (const t of times) {
    const i = Math.min(Math.floor((t - min) / step), buckets - 1);
    counts[i]++;
  }
  return counts.map((count, i) => ({
    label: (min + i * step).toFixed(1),
    count,
  }));
}

export function BenchmarkPanel() {
  const [n, setN] = useState(100);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [benchResults, setBenchResults] = useState(null);
  const cancelRef = useRef(false);

  const handleRun = useCallback(() => {
    setRunning(true);
    setBenchResults(null);
    setProgress(0);
    cancelRef.current = false;

    const allResults = [];
    let done = 0;

    function runBatch(startSeed) {
      if (cancelRef.current) {
        setRunning(false);
        return;
      }

      for (let i = 0; i < BATCH_SIZE && done + i < n; i++) {
        const seed = startSeed + i;
        try {
          const maze = generateMaze({ seed, algorithm: 'backtracker', size: 16 });
          const { results } = runSimulation(maze, {
            explorer: 'floodFill',
            planner: 'astar',
            verification: false,
          });
          const explorePhase = results.phases.find((p) => p.phase === 1);
          allResults.push({
            seed,
            success: results.success,
            totalTime: results.totalSimTime || 0,
            exploredCells: explorePhase?.cells || 0,
            pathLength: results.pathLength || 0,
          });
        } catch {
          allResults.push({ seed, success: false, totalTime: 0, exploredCells: 0, pathLength: 0 });
        }
      }

      done += BATCH_SIZE;
      const newDone = Math.min(done, n);
      setProgress(newDone);

      if (newDone >= n) {
        setBenchResults(allResults.slice(0, n));
        setRunning(false);
        return;
      }

      requestAnimationFrame(() => runBatch(startSeed + BATCH_SIZE));
    }

    requestAnimationFrame(() => runBatch(1));
  }, [n]);

  const handleCancel = () => {
    cancelRef.current = true;
  };

  const pct = n > 0 ? (progress / n) * 100 : 0;

  const successRate = benchResults
    ? (benchResults.filter((r) => r.success).length / benchResults.length) * 100
    : null;

  const avgTotalTime = benchResults
    ? benchResults.filter((r) => r.success).reduce((s, r) => s + r.totalTime, 0) /
      Math.max(1, benchResults.filter((r) => r.success).length)
    : null;

  const avgCells = benchResults
    ? benchResults.reduce((s, r) => s + r.exploredCells, 0) / benchResults.length
    : null;

  const histData = benchResults ? buildHistogramData(benchResults) : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', padding: '14px 16px' }}>
      <div
        style={{
          fontSize: '11px',
          fontWeight: 600,
          color: 'var(--color-text-muted)',
          textTransform: 'uppercase',
          letterSpacing: '0.07em',
        }}
      >
        Benchmark
      </div>

      {/* N selector */}
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
        {N_OPTIONS.map((val) => (
          <button
            key={val}
            type="button"
            onClick={() => setN(val)}
            disabled={running}
            style={{
              padding: '4px 10px',
              borderRadius: '6px',
              border: `1px solid ${val === n ? 'var(--color-cyan)' : 'var(--color-border)'}`,
              background: val === n ? 'rgba(46,196,182,0.12)' : 'var(--color-panel-alt)',
              color: val === n ? 'var(--color-cyan)' : 'var(--color-text-muted)',
              fontSize: '12px',
              fontWeight: val === n ? 600 : 400,
              cursor: running ? 'not-allowed' : 'pointer',
              opacity: running ? 0.6 : 1,
            }}
          >
            {val}
          </button>
        ))}
      </div>

      {/* Run / Cancel button */}
      <div style={{ display: 'flex', gap: '8px' }}>
        <Button
          variant="primary"
          size="sm"
          onClick={handleRun}
          disabled={running}
          style={{ flex: 1, justifyContent: 'center' }}
        >
          Lancer ({n} labyrinthes)
        </Button>
        {running && (
          <Button variant="danger" size="sm" onClick={handleCancel}>
            Annuler
          </Button>
        )}
      </div>

      {/* Progress bar */}
      {(running || progress > 0) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--color-text-muted)' }}>
            <span>{progress} / {n}</span>
            <span style={{ fontFamily: 'var(--font-mono)' }}>{pct.toFixed(0)} %</span>
          </div>
          <div style={{ height: '5px', background: 'var(--color-border)', borderRadius: '3px', overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                width: `${pct}%`,
                background: 'var(--color-cyan)',
                transition: 'width 80ms ease',
                borderRadius: '3px',
              }}
            />
          </div>
        </div>
      )}

      {/* Results */}
      {benchResults && (
        <>
          {/* Stats cards */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
            {[
              { label: 'Succès', value: `${successRate?.toFixed(1)} %`, color: successRate > 90 ? 'var(--color-green)' : 'var(--color-amber)' },
              { label: 'T. moyen', value: avgTotalTime != null ? `${avgTotalTime.toFixed(2)} s` : '—', color: 'var(--color-cyan)' },
              { label: 'Cases moy.', value: avgCells != null ? avgCells.toFixed(1) : '—', color: 'var(--color-blue)' },
            ].map(({ label, value, color }) => (
              <div
                key={label}
                style={{
                  background: 'var(--color-panel-alt)',
                  border: '1px solid var(--color-border)',
                  borderRadius: '6px',
                  padding: '8px 10px',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: '10px', color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '3px' }}>
                  {label}
                </div>
                <div style={{ fontSize: '13px', fontWeight: 700, color, fontFamily: 'var(--font-mono)' }}>
                  {value}
                </div>
              </div>
            ))}
          </div>

          {/* Histogram */}
          {histData.length > 0 && (
            <div>
              <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 600 }}>
                Distribution des temps (s)
              </div>
              <ResponsiveContainer width="100%" height={100}>
                <BarChart data={histData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                  <XAxis dataKey="label" tick={{ fill: 'var(--color-text-muted)', fontSize: 9 }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                  <YAxis hide />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--color-panel)',
                      border: '1px solid var(--color-border)',
                      borderRadius: '6px',
                      fontSize: '11px',
                      color: 'var(--color-text)',
                    }}
                    formatter={(v) => [v, 'labyrinthes']}
                    labelFormatter={(l) => `~${l} s`}
                  />
                  <Bar dataKey="count" fill="var(--color-cyan)" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Export CSV */}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => downloadCsv(benchResults)}
            style={{ justifyContent: 'center' }}
          >
            Exporter CSV
          </Button>
        </>
      )}
    </div>
  );
}
