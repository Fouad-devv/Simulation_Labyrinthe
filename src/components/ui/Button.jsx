import React from 'react';

const VARIANT_STYLES = {
  primary: {
    background: 'var(--color-cyan)',
    color: '#070B14',
    border: 'none',
    hoverBg: '#25a99d',
  },
  secondary: {
    background: 'var(--color-panel)',
    color: 'var(--color-text)',
    border: '1px solid var(--color-border)',
    hoverBg: 'var(--color-panel-alt)',
  },
  danger: {
    background: 'var(--color-red)',
    color: '#fff',
    border: 'none',
    hoverBg: '#c42d38',
  },
  ghost: {
    background: 'transparent',
    color: 'var(--color-text-muted)',
    border: '1px solid transparent',
    hoverBg: 'rgba(255,255,255,0.06)',
  },
};

const SIZE_STYLES = {
  sm: { padding: '4px 10px', fontSize: '12px', borderRadius: '6px', height: '28px' },
  md: { padding: '6px 14px', fontSize: '13px', borderRadius: '8px', height: '34px' },
  lg: { padding: '9px 20px', fontSize: '14px', borderRadius: '8px', height: '42px' },
};

/**
 * @param {{
 *   variant?: 'primary' | 'secondary' | 'danger' | 'ghost',
 *   size?: 'sm' | 'md' | 'lg',
 *   children: React.ReactNode,
 *   disabled?: boolean,
 *   onClick?: () => void,
 *   type?: string,
 *   title?: string,
 *   style?: React.CSSProperties,
 *   className?: string,
 * }} props
 */
export function Button({
  variant = 'secondary',
  size = 'md',
  children,
  disabled = false,
  onClick,
  type = 'button',
  title,
  style,
  className = '',
  ...rest
}) {
  const v = VARIANT_STYLES[variant] ?? VARIANT_STYLES.secondary;
  const s = SIZE_STYLES[size] ?? SIZE_STYLES.md;

  return (
    <button
      type={type}
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '6px',
        cursor: disabled ? 'not-allowed' : 'pointer',
        fontFamily: 'var(--font-sans)',
        fontWeight: 500,
        lineHeight: 1,
        transition: 'background 150ms ease, opacity 150ms ease, border-color 150ms ease',
        outline: 'none',
        whiteSpace: 'nowrap',
        userSelect: 'none',
        opacity: disabled ? 0.5 : 1,
        background: v.background,
        color: v.color,
        border: v.border,
        ...s,
        ...style,
      }}
      onMouseEnter={(e) => {
        if (!disabled) e.currentTarget.style.background = v.hoverBg;
      }}
      onMouseLeave={(e) => {
        if (!disabled) e.currentTarget.style.background = v.background;
      }}
      {...rest}
    >
      {children}
    </button>
  );
}
