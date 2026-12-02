import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  LabelList,
} from 'recharts';

function formatTime(seconds) {
  if (seconds == null || isNaN(seconds)) return '—';
  const totalCs = Math.round(seconds * 100);
  const cs = totalCs % 100;
  const totalSec = Math.floor(totalCs / 100);
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60);
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const phase = payload[0]?.payload;
  return (
    <div
      style={{
        background: 'var(--color-panel)',
        border: '1px solid var(--color-border)',
        borderRadius: '6px',
        padding: '8px 12px',
        fontSize: '12px',
        color: 'var(--color-text)',
      }}
    >
      <div style={{ fontWeight: 600, marginBottom: '4px' }}>{phase.name}</div>
      <div style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-cyan)' }}>
        {formatTime(phase.time)}
      </div>
      <div style={{ color: 'var(--color-text-muted)', marginTop: '2px' }}>
        {phase.pct?.toFixed(1)} %
      </div>
    </div>
  );
};

export function TimeBreakdownChart({ results }) {
  if (!results || !results.phases || results.phases.length === 0) return null;

  const totalTime = results.phases.reduce((sum, p) => sum + (p.time || 0), 0);
  if (totalTime <= 0) return null;

  const data = results.phases.map((p) => ({
    name: p.name,
    time: p.time || 0,
    pct: totalTime > 0 ? ((p.time || 0) / totalTime) * 100 : 0,
    color: p.color || '#8A9BB5',
    phase: p.phase,
  }));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div
        style={{
          fontSize: '11px',
          fontWeight: 600,
          color: 'var(--color-text-muted)',
          textTransform: 'uppercase',
          letterSpacing: '0.07em',
        }}
      >
        Répartition du temps
      </div>

      {/* Stacked horizontal bar */}
      <div
        style={{
          display: 'flex',
          height: '28px',
          borderRadius: '6px',
          overflow: 'hidden',
          border: '1px solid var(--color-border)',
        }}
      >
        {data.map((d, _i) => (
          <div
            key={d.phase}
            title={`${d.name}: ${formatTime(d.time)} (${d.pct.toFixed(1)}%)`}
            style={{
              width: `${d.pct}%`,
              background: d.color,
              transition: 'width 400ms ease',
              minWidth: d.pct > 2 ? undefined : 0,
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {d.pct > 10 && (
              <span style={{ fontSize: '10px', fontWeight: 600, color: '#000', opacity: 0.7, whiteSpace: 'nowrap' }}>
                {d.pct.toFixed(0)}%
              </span>
            )}
          </div>
        ))}
      </div>

      {/* Legend */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 14px', marginTop: '2px' }}>
        {data.map((d) => (
          <div key={d.phase} style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px', color: 'var(--color-text-muted)' }}>
            <span
              style={{
                display: 'inline-block',
                width: '8px',
                height: '8px',
                borderRadius: '2px',
                background: d.color,
                flexShrink: 0,
              }}
            />
            <span style={{ color: 'var(--color-text)' }}>{d.name}</span>
            <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text-muted)' }}>
              {formatTime(d.time)}
            </span>
          </div>
        ))}
      </div>

      {/* Recharts bar chart for relative time */}
      <ResponsiveContainer width="100%" height={90}>
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 0, right: 40, left: 0, bottom: 0 }}
        >
          <XAxis type="number" hide domain={[0, totalTime]} />
          <YAxis
            type="category"
            dataKey="name"
            width={80}
            tick={{ fill: 'var(--color-text-muted)', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<CustomTooltip />} />
          <Bar dataKey="time" radius={[0, 3, 3, 0]}>
            {data.map((entry) => (
              <Cell key={entry.phase} fill={entry.color} />
            ))}
            <LabelList
              dataKey="pct"
              position="right"
              formatter={(v) => `${v.toFixed(1)}%`}
              style={{ fill: 'var(--color-text-muted)', fontSize: 10 }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
