import React from 'react';
import { MazeCanvas } from './MazeCanvas.jsx';

/**
 * Split view: real maze on the left, robot knowledge map on the right.
 */
export function SplitView() {
  return (
    <div
      style={{
        display: 'flex',
        width: '100%',
        height: '100%',
        gap: '1px',
        background: 'var(--color-border)',
      }}
    >
      <div style={{ flex: 1, minWidth: 0, background: 'var(--color-bg)' }}>
        <MazeCanvas useReal label="Vue réelle" />
      </div>
      <div style={{ flex: 1, minWidth: 0, background: 'var(--color-bg)' }}>
        <MazeCanvas useKnowledge label="Carte du robot" />
      </div>
    </div>
  );
}
