import React, { useState, useRef } from 'react';

/**
 * Simple tooltip on hover.
 * Wraps its children; tooltip appears above by default.
 *
 * @param {{
 *   content: string,
 *   children: React.ReactNode,
 *   placement?: 'top' | 'bottom' | 'left' | 'right',
 * }} props
 */
export function Tooltip({ content, children, placement = 'top' }) {
  const [visible, setVisible] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const wrapRef = useRef(null);

  if (!content) return <>{children}</>;

  const show = () => setVisible(true);
  const hide = () => setVisible(false);

  const OFFSET = 8;

  const updatePos = (_e) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const r = wrap.getBoundingClientRect();

    let top, left;
    switch (placement) {
      case 'bottom':
        top = r.bottom + OFFSET;
        left = r.left + r.width / 2;
        break;
      case 'left':
        top = r.top + r.height / 2;
        left = r.left - OFFSET;
        break;
      case 'right':
        top = r.top + r.height / 2;
        left = r.right + OFFSET;
        break;
      default: // top
        top = r.top - OFFSET;
        left = r.left + r.width / 2;
    }
    setPos({ top, left });
  };

  const transformMap = {
    top: 'translate(-50%, -100%)',
    bottom: 'translate(-50%, 0)',
    left: 'translate(-100%, -50%)',
    right: 'translate(0, -50%)',
  };

  return (
    <span
      ref={wrapRef}
      onMouseEnter={(e) => { updatePos(e); show(); }}
      onMouseLeave={hide}
      onFocus={(e) => { updatePos(e); show(); }}
      onBlur={hide}
      style={{ display: 'inline-flex', position: 'relative' }}
    >
      {children}

      {visible && (
        <div
          role="tooltip"
          style={{
            position: 'fixed',
            top: pos.top,
            left: pos.left,
            transform: transformMap[placement],
            background: 'var(--color-panel-alt)',
            border: '1px solid var(--color-border)',
            borderRadius: '6px',
            padding: '5px 9px',
            fontSize: '12px',
            color: 'var(--color-text)',
            whiteSpace: 'nowrap',
            boxShadow: 'var(--shadow-md)',
            zIndex: 3000,
            pointerEvents: 'none',
          }}
        >
          {content}
        </div>
      )}
    </span>
  );
}
