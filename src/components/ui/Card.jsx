import React from 'react';

/**
 * Panel card with 12px radius, 1px border, soft shadow.
 * @param {{
 *   children: React.ReactNode,
 *   style?: React.CSSProperties,
 *   className?: string,
 *   padding?: string,
 *   onClick?: () => void,
 * }} props
 */
export function Card({ children, style, className = '', padding = '16px', onClick }) {
  return (
    <div
      className={className}
      onClick={onClick}
      style={{
        background: 'var(--color-panel)',
        border: '1px solid var(--color-border)',
        borderRadius: '12px',
        boxShadow: 'var(--shadow-sm)',
        padding,
        cursor: onClick ? 'pointer' : undefined,
        transition: onClick ? 'border-color 150ms ease' : undefined,
        ...style,
      }}
      onMouseEnter={onClick ? (e) => { e.currentTarget.style.borderColor = 'var(--color-cyan)'; } : undefined}
      onMouseLeave={onClick ? (e) => { e.currentTarget.style.borderColor = 'var(--color-border)'; } : undefined}
    >
      {children}
    </div>
  );
}
