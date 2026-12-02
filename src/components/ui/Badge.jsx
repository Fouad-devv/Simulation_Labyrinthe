import React from 'react';

const COLOR_MAP = {
  cyan: { bg: 'rgba(46,196,182,0.15)', text: 'var(--color-cyan)', border: 'rgba(46,196,182,0.3)' },
  red: { bg: 'rgba(230,57,70,0.15)', text: 'var(--color-red)', border: 'rgba(230,57,70,0.3)' },
  amber: { bg: 'rgba(255,183,3,0.15)', text: 'var(--color-amber)', border: 'rgba(255,183,3,0.3)' },
  blue: { bg: 'rgba(78,168,222,0.15)', text: 'var(--color-blue)', border: 'rgba(78,168,222,0.3)' },
  violet: { bg: 'rgba(179,136,255,0.15)', text: 'var(--color-violet)', border: 'rgba(179,136,255,0.3)' },
  green: { bg: 'rgba(82,210,115,0.15)', text: 'var(--color-green)', border: 'rgba(82,210,115,0.3)' },
  muted: { bg: 'rgba(138,155,181,0.12)', text: 'var(--color-text-muted)', border: 'var(--color-border)' },
};

/**
 * @param {{
 *   color?: keyof typeof COLOR_MAP,
 *   children: React.ReactNode,
 *   size?: 'sm' | 'md',
 * }} props
 */
export function Badge({ color = 'muted', children, size = 'sm' }) {
  const c = COLOR_MAP[color] ?? COLOR_MAP.muted;

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: size === 'sm' ? '2px 7px' : '3px 10px',
        borderRadius: '999px',
        fontSize: size === 'sm' ? '11px' : '12px',
        fontWeight: 500,
        lineHeight: 1.5,
        background: c.bg,
        color: c.text,
        border: `1px solid ${c.border}`,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </span>
  );
}
