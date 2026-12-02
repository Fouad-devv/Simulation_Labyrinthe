import React, { useId } from 'react';

/**
 * @param {{
 *   label?: string,
 *   value: string,
 *   onChange: (val: string) => void,
 *   options: Array<{ value: string, label: string }>,
 *   disabled?: boolean,
 *   id?: string,
 * }} props
 */
export function Select({ label, value, onChange, options = [], disabled = false, id }) {
  const generatedId = useId();
  const selectId = id ?? `select-${label?.replace(/\s+/g, '-').toLowerCase() ?? generatedId}`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
      {label && (
        <label
          htmlFor={selectId}
          style={{
            fontSize: '11px',
            fontWeight: 500,
            color: 'var(--color-text-muted)',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
          }}
        >
          {label}
        </label>
      )}
      <select
        id={selectId}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        style={{
          appearance: 'none',
          WebkitAppearance: 'none',
          background: `var(--color-panel-alt) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%238A9BB5' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E") no-repeat right 10px center`,
          border: '1px solid var(--color-border)',
          borderRadius: '6px',
          color: 'var(--color-text)',
          fontSize: '13px',
          fontFamily: 'var(--font-sans)',
          padding: '6px 30px 6px 10px',
          cursor: disabled ? 'not-allowed' : 'pointer',
          outline: 'none',
          width: '100%',
          transition: 'border-color 150ms ease',
          opacity: disabled ? 0.5 : 1,
        }}
        onFocus={(e) => { e.target.style.borderColor = 'var(--color-cyan)'; }}
        onBlur={(e) => { e.target.style.borderColor = 'var(--color-border)'; }}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
