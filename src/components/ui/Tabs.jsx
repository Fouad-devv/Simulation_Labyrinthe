import React from 'react';

/**
 * Segmented control tabs.
 * @param {{
 *   items: Array<{ id: string, label: string }>,
 *   value: string,
 *   onChange: (id: string) => void,
 *   size?: 'sm' | 'md',
 * }} props
 */
export function Tabs({ items, value, onChange, size = 'md' }) {
  const isSmall = size === 'sm';

  return (
    <div
      role="tablist"
      style={{
        display: 'inline-flex',
        background: 'var(--color-panel-alt)',
        border: '1px solid var(--color-border)',
        borderRadius: '8px',
        padding: '3px',
        gap: '2px',
      }}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            role="tab"
            aria-selected={active}
            type="button"
            onClick={() => onChange(item.id)}
            style={{
              padding: isSmall ? '4px 10px' : '5px 14px',
              borderRadius: '6px',
              border: 'none',
              cursor: 'pointer',
              fontSize: isSmall ? '12px' : '13px',
              fontWeight: active ? 600 : 400,
              fontFamily: 'var(--font-sans)',
              color: active ? '#070B14' : 'var(--color-text-muted)',
              background: active ? 'var(--color-cyan)' : 'transparent',
              transition: 'background 150ms ease, color 150ms ease',
              whiteSpace: 'nowrap',
              outline: 'none',
            }}
            onFocus={(e) => {
              if (!active) e.target.style.color = 'var(--color-text)';
            }}
            onBlur={(e) => {
              if (!active) e.target.style.color = 'var(--color-text-muted)';
            }}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
