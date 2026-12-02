import React from 'react';

/**
 * @param {{
 *   label?: string,
 *   min: number,
 *   max: number,
 *   step?: number,
 *   value: number,
 *   onChange: (val: number) => void,
 *   disabled?: boolean,
 *   showValue?: boolean,
 *   formatValue?: (val: number) => string,
 * }} props
 */
export function Slider({
  label,
  min,
  max,
  step = 1,
  value,
  onChange,
  disabled = false,
  showValue = true,
  formatValue,
}) {
  const pct = ((value - min) / (max - min)) * 100;
  const displayVal = formatValue ? formatValue(value) : String(value);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
      {(label || showValue) && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          {label && (
            <label
              style={{
                fontSize: '11px',
                fontWeight: 500,
                color: 'var(--color-text-muted)',
                letterSpacing: '0.06em',
              }}
            >
              {label}
            </label>
          )}
          {showValue && (
            <span
              style={{
                fontSize: '12px',
                fontFamily: 'var(--font-mono)',
                color: 'var(--color-cyan)',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {displayVal}
            </span>
          )}
        </div>
      )}

      <div style={{ position: 'relative', height: '20px', display: 'flex', alignItems: 'center' }}>
        {/* Track background */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            height: '4px',
            borderRadius: '2px',
            background: 'var(--color-border)',
          }}
        />
        {/* Track fill */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            width: `${pct}%`,
            height: '4px',
            borderRadius: '2px',
            background: 'var(--color-cyan)',
            transition: 'width 60ms linear',
          }}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(Number(e.target.value))}
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            width: '100%',
            appearance: 'none',
            WebkitAppearance: 'none',
            background: 'transparent',
            cursor: disabled ? 'not-allowed' : 'pointer',
            margin: 0,
            padding: 0,
            opacity: disabled ? 0.5 : 1,
          }}
        />
      </div>

      <style>{`
        input[type=range]::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 14px;
          height: 14px;
          border-radius: 50%;
          background: var(--color-cyan);
          border: 2px solid var(--color-panel);
          cursor: pointer;
          box-shadow: 0 0 0 1px var(--color-cyan);
        }
        input[type=range]::-moz-range-thumb {
          width: 14px;
          height: 14px;
          border-radius: 50%;
          background: var(--color-cyan);
          border: 2px solid var(--color-panel);
          cursor: pointer;
        }
      `}</style>
    </div>
  );
}
