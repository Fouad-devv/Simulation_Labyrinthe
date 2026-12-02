import React from 'react';
import { Badge } from '../ui/Badge.jsx';

function formatTime(seconds) {
  if (seconds == null || isNaN(seconds)) return '--:--.-';
  const totalCs = Math.round(seconds * 100);
  const cs = totalCs % 100;
  const totalSec = Math.floor(totalCs / 100);
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60);
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}


function colorDot(hexColor) {
  return (
    <span
      style={{
        display: 'inline-block',
        width: '8px',
        height: '8px',
        borderRadius: '50%',
        background: hexColor || 'var(--color-text-muted)',
        flexShrink: 0,
        marginRight: '6px',
      }}
    />
  );
}

export function PhaseTable({ results }) {
  if (!results || !results.phases || results.phases.length === 0) return null;

  const phases = results.phases;
  const totalTime = phases.reduce((sum, p) => sum + (p.time || 0), 0);
  const BUDGET = 600; // 10 minutes in seconds
  const budgetPct = Math.min(100, (totalTime / BUDGET) * 100);

  const thStyle = {
    fontSize: '10px',
    fontWeight: 600,
    color: 'var(--color-text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.07em',
    padding: '6px 8px',
    textAlign: 'left',
    borderBottom: '1px solid var(--color-border)',
    whiteSpace: 'nowrap',
  };

  const tdStyle = {
    padding: '6px 8px',
    fontSize: '12px',
    color: 'var(--color-text)',
    borderBottom: '1px solid rgba(34,48,74,0.5)',
    whiteSpace: 'nowrap',
  };

  const monoStyle = {
    fontFamily: 'var(--font-mono)',
    fontVariantNumeric: 'tabular-nums',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {/* Optional badge */}
      {results.optimalPathProved && (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Badge color="green">✓ Chemin optimal prouvé</Badge>
        </div>
      )}

      {/* Table */}
      <div
        style={{
          overflowX: 'auto',
          border: '1px solid var(--color-border)',
          borderRadius: '8px',
          background: 'var(--color-panel-alt)',
        }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
          <thead>
            <tr>
              <th style={thStyle}>Phase</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>Temps simulé</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>Distance</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>Cases</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>Virages</th>
            </tr>
          </thead>
          <tbody>
            {phases.map((p) => (
              <tr key={p.phase}>
                <td style={tdStyle}>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    {colorDot(p.color)}
                    <span>{p.name}</span>
                  </div>
                </td>
                <td style={{ ...tdStyle, ...monoStyle, textAlign: 'right', color: 'var(--color-cyan)' }}>
                  {formatTime(p.time)}
                </td>
                <td style={{ ...tdStyle, ...monoStyle, textAlign: 'right' }}>
                  {p.distance != null ? `${p.distance.toFixed(2)} m` : '—'}
                </td>
                <td style={{ ...tdStyle, ...monoStyle, textAlign: 'right' }}>
                  {p.cells != null ? p.cells : '—'}
                </td>
                <td style={{ ...tdStyle, ...monoStyle, textAlign: 'right' }}>
                  {p.turns != null ? p.turns : '—'}
                </td>
              </tr>
            ))}
            {/* Total row */}
            <tr style={{ background: 'rgba(46,196,182,0.05)' }}>
              <td style={{ ...tdStyle, fontWeight: 600, color: 'var(--color-text)', borderBottom: 'none' }}>
                Total
              </td>
              <td style={{ ...tdStyle, ...monoStyle, textAlign: 'right', fontWeight: 700, color: 'var(--color-cyan)', borderBottom: 'none' }}>
                {formatTime(totalTime)}
              </td>
              <td style={{ ...tdStyle, borderBottom: 'none' }} />
              <td style={{ ...tdStyle, borderBottom: 'none' }} />
              <td style={{ ...tdStyle, borderBottom: 'none' }} />
            </tr>
          </tbody>
        </table>
      </div>

      {/* Budget progress */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 600 }}>
            Budget concours (10 min)
          </span>
          <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: budgetPct < 70 ? 'var(--color-green)' : budgetPct < 90 ? 'var(--color-amber)' : 'var(--color-red)' }}>
            {budgetPct.toFixed(1)} %
          </span>
        </div>
        <div
          style={{
            height: '6px',
            borderRadius: '3px',
            background: 'var(--color-border)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${budgetPct}%`,
              borderRadius: '3px',
              background: budgetPct < 70 ? 'var(--color-green)' : budgetPct < 90 ? 'var(--color-amber)' : 'var(--color-red)',
              transition: 'width 400ms ease',
            }}
          />
        </div>
      </div>
    </div>
  );
}
