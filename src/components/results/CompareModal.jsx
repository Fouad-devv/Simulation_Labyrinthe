import React, { useState, useCallback } from 'react';
import { Modal } from '../ui/Modal.jsx';
import { Button } from '../ui/Button.jsx';
import { runSimulation } from '../../engine/simulation/runSimulation.js';

const EXPLORERS = ['floodFill', 'wallLeft', 'wallRight', 'dfs'];
const PLANNERS = ['astar', 'dijkstra', 'bfs'];

const EXPLORER_NAMES = {
  floodFill: 'Flood Fill',
  wallLeft: 'Mur gauche',
  wallRight: 'Mur droit',
  dfs: 'DFS',
};

const PLANNER_NAMES = {
  astar: 'A*',
  dijkstra: 'Dijkstra',
  bfs: 'BFS',
};

function formatTime(seconds) {
  if (seconds == null || isNaN(seconds) || seconds < 0) return '—';
  const totalCs = Math.round(seconds * 100);
  const cs = totalCs % 100;
  const totalSec = Math.floor(totalCs / 100);
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60);
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function CompareModal({ isOpen, onClose, maze, options = {} }) {
  const [running, setRunning] = useState(false);
  const [rows, setRows] = useState([]);
  const [sortKey, setSortKey] = useState('totalTime');
  const [sortDir, setSortDir] = useState(1);
  const [progress, setProgress] = useState(0);

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir((d) => -d);
    } else {
      setSortKey(key);
      setSortDir(1);
    }
  };

  const handleRun = useCallback(() => {
    if (!maze) return;
    setRunning(true);
    setRows([]);
    setProgress(0);

    const combinations = [];
    for (const explorer of EXPLORERS) {
      for (const planner of PLANNERS) {
        combinations.push({ explorer, planner });
      }
    }

    const results = [];
    let idx = 0;

    function runNext() {
      if (idx >= combinations.length) {
        setRows(results);
        setRunning(false);
        return;
      }

      const combo = combinations[idx++];
      setProgress(idx);

      setTimeout(() => {
        try {
          const { results: res } = runSimulation(maze, {
            ...options,
            explorer: combo.explorer,
            planner: combo.planner,
          });

          const exploreTime = res.phases.find(p => p.phase === 1)?.time || 0;
          const runTime = res.phases.find(p => p.phase === 5)?.time || 0;
          const exploreCells = res.phases.find(p => p.phase === 1)?.cells || 0;

          results.push({
            explorer: combo.explorer,
            planner: combo.planner,
            success: res.success,
            cells: exploreCells,
            exploreTime,
            runTime,
            totalTime: res.totalSimTime || 0,
          });
        } catch {
          results.push({
            explorer: combo.explorer,
            planner: combo.planner,
            success: false,
            cells: 0,
            exploreTime: 0,
            runTime: 0,
            totalTime: Infinity,
          });
        }

        runNext();
      }, 0);
    }

    setTimeout(runNext, 0);
  }, [maze, options]);

  const sortedRows = [...rows].sort((a, b) => {
    const av = a[sortKey] ?? 0;
    const bv = b[sortKey] ?? 0;
    if (av < bv) return -sortDir;
    if (av > bv) return sortDir;
    return 0;
  });

  const bestIdx = sortedRows.length > 0
    ? sortedRows.reduce((best, row, i) =>
        (row.success && (sortedRows[best]?.totalTime ?? Infinity) > (row.totalTime ?? Infinity)) ? i : best, 0)
    : -1;

  const thStyle = {
    padding: '7px 10px',
    fontSize: '11px',
    fontWeight: 600,
    color: 'var(--color-text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
    textAlign: 'left',
    borderBottom: '1px solid var(--color-border)',
    cursor: 'pointer',
    userSelect: 'none',
    whiteSpace: 'nowrap',
  };

  const tdStyle = {
    padding: '7px 10px',
    fontSize: '12px',
    color: 'var(--color-text)',
    borderBottom: '1px solid rgba(34,48,74,0.4)',
    whiteSpace: 'nowrap',
  };

  const monoStyle = { fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums' };

  const totalCombinations = EXPLORERS.length * PLANNERS.length;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Comparaison des algorithmes" width="720px">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', justifyContent: 'space-between' }}>
          <div style={{ fontSize: '13px', color: 'var(--color-text-muted)' }}>
            {totalCombinations} combinaisons ({EXPLORERS.length} explorateurs × {PLANNERS.length} planificateurs)
          </div>
          <Button
            variant="primary"
            size="md"
            onClick={handleRun}
            disabled={running || !maze}
          >
            {running ? `Calcul… ${progress}/${totalCombinations}` : 'Lancer la comparaison'}
          </Button>
        </div>

        {/* Progress bar */}
        {running && (
          <div style={{ height: '4px', background: 'var(--color-border)', borderRadius: '2px', overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                width: `${(progress / totalCombinations) * 100}%`,
                background: 'var(--color-cyan)',
                transition: 'width 100ms ease',
                borderRadius: '2px',
              }}
            />
          </div>
        )}

        {/* Results table */}
        {sortedRows.length > 0 && (
          <div style={{ overflowX: 'auto', border: '1px solid var(--color-border)', borderRadius: '8px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {[
                    { key: 'explorer', label: 'Explorateur' },
                    { key: 'planner', label: 'Planificateur' },
                    { key: 'success', label: 'Succès' },
                    { key: 'cells', label: 'Cases' },
                    { key: 'exploreTime', label: 'T. exploration' },
                    { key: 'runTime', label: 'T. course' },
                    { key: 'totalTime', label: 'T. total' },
                  ].map(({ key, label }) => (
                    <th
                      key={key}
                      style={{ ...thStyle, color: sortKey === key ? 'var(--color-cyan)' : 'var(--color-text-muted)' }}
                      onClick={() => handleSort(key)}
                    >
                      {label}
                      {sortKey === key ? (sortDir === 1 ? ' ↑' : ' ↓') : ''}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sortedRows.map((row, i) => {
                  const isBest = i === bestIdx;
                  return (
                    <tr
                      key={`${row.explorer}-${row.planner}`}
                      style={{
                        background: isBest
                          ? 'rgba(46,196,182,0.08)'
                          : i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.02)',
                      }}
                    >
                      <td style={tdStyle}>{EXPLORER_NAMES[row.explorer] || row.explorer}</td>
                      <td style={tdStyle}>{PLANNER_NAMES[row.planner] || row.planner}</td>
                      <td style={tdStyle}>
                        <span style={{ color: row.success ? 'var(--color-green)' : 'var(--color-red)', fontWeight: 600 }}>
                          {row.success ? '✓' : '✗'}
                        </span>
                        {isBest && (
                          <span
                            style={{
                              marginLeft: '6px',
                              fontSize: '10px',
                              background: 'rgba(46,196,182,0.15)',
                              color: 'var(--color-cyan)',
                              border: '1px solid rgba(46,196,182,0.3)',
                              borderRadius: '999px',
                              padding: '1px 6px',
                              fontWeight: 600,
                            }}
                          >
                            Meilleur
                          </span>
                        )}
                      </td>
                      <td style={{ ...tdStyle, ...monoStyle }}>{row.cells}</td>
                      <td style={{ ...tdStyle, ...monoStyle, color: 'var(--color-blue)' }}>
                        {formatTime(row.exploreTime)}
                      </td>
                      <td style={{ ...tdStyle, ...monoStyle, color: 'var(--color-green)' }}>
                        {formatTime(row.runTime)}
                      </td>
                      <td style={{ ...tdStyle, ...monoStyle, fontWeight: isBest ? 700 : 400, color: isBest ? 'var(--color-cyan)' : 'var(--color-text)' }}>
                        {formatTime(row.totalTime)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!running && rows.length === 0 && (
          <div style={{ textAlign: 'center', padding: '32px', color: 'var(--color-text-muted)', fontSize: '13px' }}>
            Cliquez sur "Lancer la comparaison" pour comparer toutes les combinaisons.
          </div>
        )}
      </div>
    </Modal>
  );
}
