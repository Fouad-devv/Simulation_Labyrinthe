import React from 'react';
import { PRESETS } from '../../engine/motion/profile.js';
import { useSimulationStore } from '../../store/simulationStore.js';

const PRESET_KEYS = ['prototype', 'competition'];

const PARAM_LABELS = {
  exploreSpeed: { label: 'Vitesse exploration', unit: 'm/s' },
  exploreAccel: { label: 'Accélération', unit: 'm/s²' },
  pivotTurn90: { label: 'Virage 90° (pivot)', unit: 's' },
  pivotTurn180: { label: 'Virage 180° (pivot)', unit: 's' },
  runVMax: { label: 'Vitesse max (run)', unit: 'm/s' },
  runAccel: { label: 'Accélération (run)', unit: 'm/s²' },
  latAccel: { label: 'Accél. latérale', unit: 'm/s²' },
  turnRadius: { label: 'Rayon de virage', unit: 'm' },
};

export function RobotPanel() {
  const options = useSimulationStore((s) => s.options);
  const setOptions = useSimulationStore((s) => s.setOptions);

  const selectedPreset = options.preset;
  const preset = PRESETS[selectedPreset];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', padding: '16px' }}>
      <div
        style={{
          fontSize: '11px',
          fontWeight: 600,
          color: 'var(--color-text-muted)',
          textTransform: 'uppercase',
          letterSpacing: '0.08em',
          paddingBottom: '4px',
          borderBottom: '1px solid var(--color-border)',
        }}
      >
        Profil robot
      </div>

      {/* Preset selector */}
      <div style={{ display: 'flex', gap: '8px' }}>
        {PRESET_KEYS.map((key) => {
          const p = PRESETS[key];
          const active = key === selectedPreset;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setOptions({ preset: key })}
              style={{
                flex: 1,
                padding: '10px 8px',
                borderRadius: '8px',
                border: `1px solid ${active ? 'var(--color-cyan)' : 'var(--color-border)'}`,
                background: active ? 'rgba(46,196,182,0.1)' : 'var(--color-panel-alt)',
                color: active ? 'var(--color-cyan)' : 'var(--color-text-muted)',
                fontSize: '12px',
                fontWeight: active ? 600 : 400,
                cursor: 'pointer',
                transition: 'all 150ms ease',
                textAlign: 'center',
                lineHeight: 1.4,
              }}
            >
              {p.name}
            </button>
          );
        })}
      </div>

      {/* Parameters table */}
      {preset && (
        <div
          style={{
            background: 'var(--color-panel-alt)',
            border: '1px solid var(--color-border)',
            borderRadius: '8px',
            overflow: 'hidden',
          }}
        >
          {Object.entries(PARAM_LABELS).map(([key, { label, unit }], i) => (
            <div
              key={key}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '7px 12px',
                borderBottom: i < Object.keys(PARAM_LABELS).length - 1
                  ? '1px solid var(--color-border)'
                  : 'none',
              }}
            >
              <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                {label}
              </span>
              <span
                style={{
                  fontSize: '12px',
                  fontFamily: 'var(--font-mono)',
                  color: 'var(--color-text)',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {preset[key]} <span style={{ color: 'var(--color-text-muted)', fontSize: '10px' }}>{unit}</span>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
