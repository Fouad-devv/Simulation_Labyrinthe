import React from 'react';

/**
 * Toggle switch (checkbox-style).
 * @param {{
 *   checked: boolean,
 *   onChange: (checked: boolean) => void,
 *   label?: string,
 *   disabled?: boolean,
 *   size?: 'sm' | 'md',
 * }} props
 */
export function Toggle({ checked, onChange, label, disabled = false, size = 'md' }) {
  const trackW = size === 'sm' ? 32 : 38;
  const trackH = size === 'sm' ? 18 : 22;
  const thumbD = trackH - 6;
  const thumbTravel = trackW - thumbD - 6;

  return (
    <label
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        cursor: disabled ? 'not-allowed' : 'pointer',
        userSelect: 'none',
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <span
        role="switch"
        aria-checked={checked}
        onClick={() => !disabled && onChange(!checked)}
        onKeyDown={(e) => {
          if ((e.key === ' ' || e.key === 'Enter') && !disabled) onChange(!checked);
        }}
        tabIndex={disabled ? -1 : 0}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          width: `${trackW}px`,
          height: `${trackH}px`,
          borderRadius: `${trackH / 2}px`,
          background: checked ? 'var(--color-cyan)' : 'var(--color-border)',
          transition: 'background 200ms ease',
          position: 'relative',
          flexShrink: 0,
          outline: 'none',
        }}
        onFocus={(e) => { e.target.style.boxShadow = '0 0 0 2px var(--color-cyan)'; }}
        onBlur={(e) => { e.target.style.boxShadow = 'none'; }}
      >
        <span
          style={{
            position: 'absolute',
            left: `${3 + (checked ? thumbTravel : 0)}px`,
            width: `${thumbD}px`,
            height: `${thumbD}px`,
            borderRadius: '50%',
            background: '#fff',
            transition: 'left 200ms ease',
            boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
          }}
        />
      </span>
      {label && (
        <span style={{ fontSize: '13px', color: 'var(--color-text)' }}>{label}</span>
      )}
    </label>
  );
}
